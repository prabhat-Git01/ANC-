"""In-memory job queue that runs the decode -> DSP -> encode pipeline on a worker thread."""

from __future__ import annotations

import logging
import re
import shutil
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from . import dsp, media

JOB_TTL_SECONDS = 2 * 60 * 60
logger = logging.getLogger("soundclear.jobs")


class JobCancelled(Exception):
    pass


@dataclass
class Job:
    id: str
    directory: Path
    source: Path
    original_name: str
    media_kind: str
    config: dict[str, Any]
    status: str = "queued"  # queued | processing | completed | failed | cancelled
    progress: float = 0.0
    stage: str = "Queued..."
    error: str | None = None
    result: dict[str, Any] | None = None
    output_path: Path | None = None
    output_name: str | None = None
    preview_path: Path | None = None
    cancel_event: threading.Event = field(default_factory=threading.Event)
    created_at: float = field(default_factory=time.time)

    def public(self) -> dict[str, Any]:
        return {
            "jobId": self.id,
            "status": self.status,
            "progress": round(self.progress, 1),
            "stage": self.stage,
            "error": self.error,
            "result": self.result,
        }


def safe_stem(filename: str) -> str:
    stem = Path(filename).stem
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "-", stem).strip("-.")
    return cleaned[:80] or "audio"


class JobManager:
    def __init__(self, root: Path, workers: int = 1) -> None:
        self.root = root
        self.root.mkdir(parents=True, exist_ok=True)
        self._jobs: dict[str, Job] = {}
        self._lock = threading.Lock()
        self._pool = ThreadPoolExecutor(max_workers=workers, thread_name_prefix="dsp")
        self._purge_disk()

    # ------------------------------------------------------------------ public

    def create(self, original_name: str, media_kind: str, config: dict[str, Any], extension: str) -> Job:
        self.purge_expired()
        job_id = uuid.uuid4().hex
        directory = self.root / job_id
        directory.mkdir(parents=True)
        job = Job(
            id=job_id,
            directory=directory,
            source=directory / f"input{extension}",
            original_name=original_name,
            media_kind=media_kind,
            config=config,
        )
        with self._lock:
            self._jobs[job_id] = job
        return job

    def start(self, job: Job) -> None:
        self._pool.submit(self._run, job)

    def get(self, job_id: str) -> Job | None:
        with self._lock:
            return self._jobs.get(job_id)

    def cancel(self, job_id: str) -> bool:
        job = self.get(job_id)
        if not job:
            return False
        job.cancel_event.set()
        if job.status in ("queued", "processing"):
            job.status = "cancelled"
            job.stage = "Cancelled."
        self._delete(job)
        return True

    def purge_expired(self) -> None:
        cutoff = time.time() - JOB_TTL_SECONDS
        with self._lock:
            expired = [j for j in self._jobs.values() if j.created_at < cutoff]
        for job in expired:
            job.cancel_event.set()
            self._delete(job)

    def shutdown(self) -> None:
        for job in list(self._jobs.values()):
            job.cancel_event.set()
        self._pool.shutdown(wait=False, cancel_futures=True)

    # ----------------------------------------------------------------- private

    def _delete(self, job: Job) -> None:
        with self._lock:
            self._jobs.pop(job.id, None)
        shutil.rmtree(job.directory, ignore_errors=True)

    def _purge_disk(self) -> None:
        """Remove job folders left over from a previous run (their state is gone)."""
        for child in self.root.iterdir():
            if child.is_dir():
                shutil.rmtree(child, ignore_errors=True)

    def _update(self, job: Job, progress: float, stage: str) -> None:
        if job.cancel_event.is_set():
            raise JobCancelled()
        job.progress = progress
        job.stage = stage

    def _run(self, job: Job) -> None:
        if job.cancel_event.is_set():
            return
        job.status = "processing"
        started = time.time()
        try:
            self._pipeline(job)
            job.status = "completed"
            job.progress = 100.0
            job.stage = f"Done in {time.time() - started:.1f}s."
        except JobCancelled:
            job.status = "cancelled"
        except media.MediaError as exc:
            job.status = "failed"
            job.error = str(exc)
        except Exception:  # noqa: BLE001 - report any engine failure to the UI
            logger.exception("Job %s failed", job.id)
            job.status = "failed"
            job.error = "Processing failed unexpectedly. Check the backend log for details."

    def _pipeline(self, job: Job) -> None:
        cfg = job.config
        processing = cfg.get("processing", {})
        params = processing.get("parameters", {})
        enh = processing.get("enhancements", {})
        method = processing.get("method")
        mode = method if method in ("ai", "gate") else "adaptive"
        fmt = cfg.get("output", {}).get("format", "wav")

        self._update(job, 3, "Inspecting media streams...")
        info = media.probe(job.source)
        if not info.has_audio:
            raise media.MediaError("This file has no audio track to clean.")
        is_video = job.media_kind == "video" and info.has_video
        valid_formats = ("mp4", "mov") if is_video else ("wav", "mp3", "aac")
        if fmt not in valid_formats:
            fmt = valid_formats[0]

        self._update(job, 8, "Decoding audio track...")
        audio = media.decode_audio(job.source, info)
        if audio.size == 0:
            raise media.MediaError("The audio track is empty.")
        original_peaks = dsp.compute_peaks(audio)

        def on_dsp_progress(fraction: float, label: str) -> None:
            self._update(job, 15 + 60 * fraction, label)

        cleaned = dsp.process(
            audio,
            info.sample_rate,
            mode,
            dsp.AdaptiveSettings(
                suppression_intensity=float(params.get("suppressionIntensity", 68)),
                voice_preservation=float(params.get("voicePreservation", 78)),
                spectral_smoothing=float(params.get("spectralSmoothing", 45)),
            ),
            dsp.GateSettings(
                threshold_db=float(params.get("thresholdDb", -42)),
                attack_ms=float(params.get("attackMs", 12)),
                release_ms=float(params.get("releaseMs", 180)),
            ),
            dsp.Enhancements(
                voice_isolation=bool(enh.get("voiceIsolation")),
                de_reverb=bool(enh.get("deReverb")),
                wind_removal=bool(enh.get("windRemoval")),
            ),
            on_dsp_progress,
            dsp.AISettings(
                attenuation_limit_db=float(params.get("attenuationLimitDb", 100)),
                post_filter=bool(params.get("postFilter", False)),
            ),
        )
        enhanced_peaks = dsp.compute_peaks(cleaned)
        del audio

        self._update(job, 78, "Writing cleaned audio...")
        clean_wav = job.directory / "clean.wav"
        media.write_wav(clean_wav, cleaned, info.sample_rate)
        del cleaned

        stem = safe_stem(job.original_name)
        out_base = job.directory / f"{stem}-clean"
        if is_video:
            if fmt == "mov":
                self._update(job, 82, "Encoding ProRes MOV with cleaned audio...")
                output = media.encode_mov(job.source, clean_wav, out_base.with_suffix(".mov"))
                self._update(job, 93, "Building browser preview...")
                preview = media.encode_mp4(job.source, clean_wav, job.directory / "preview.mp4", info.video_codec)
            else:
                self._update(job, 82, "Muxing cleaned audio into MP4...")
                output = media.encode_mp4(job.source, clean_wav, out_base.with_suffix(".mp4"), info.video_codec)
                preview = output
        else:
            self._update(job, 85, f"Encoding {fmt.upper()}...")
            output = media.encode_audio(clean_wav, out_base, fmt)
            self._update(job, 93, "Building browser preview...")
            preview = media.encode_audio_preview(clean_wav, job.directory / "preview.m4a")

        self._update(job, 99, "Finalizing...")
        job.output_path = output
        job.output_name = output.name
        job.preview_path = preview
        job.result = {
            "previewUrl": f"/api/jobs/{job.id}/preview",
            "downloadUrl": f"/api/jobs/{job.id}/download",
            "downloadFilename": output.name,
            "outputFormat": fmt,
            "outputSizeBytes": output.stat().st_size,
            "originalPeaks": original_peaks,
            "enhancedPeaks": enhanced_peaks,
            "sampleRate": info.sample_rate,
            "channels": info.channels,
            "mode": mode,
        }
