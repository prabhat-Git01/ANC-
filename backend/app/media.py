"""FFmpeg / ffprobe helpers for decoding input media and encoding cleaned output."""

from __future__ import annotations

import json
import logging
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

import numpy as np

logger = logging.getLogger("soundclear.media")

FFMPEG = shutil.which("ffmpeg") or "ffmpeg"
FFPROBE = shutil.which("ffprobe") or "ffprobe"

# Video codecs Chromium-based browsers can play inside an MP4 container.
BROWSER_VIDEO_CODECS = {"h264", "hevc", "av1", "vp9"}
MAX_CHANNELS = 2


class MediaError(RuntimeError):
    """Raised when FFmpeg cannot read or write a file. The message is user-facing."""


@dataclass(frozen=True)
class MediaInfo:
    duration: float | None
    has_audio: bool
    has_video: bool
    sample_rate: int
    channels: int
    video_codec: str | None


def _run(args: list[str], error_message: str) -> bytes:
    try:
        result = subprocess.run(args, capture_output=True, check=False)
    except FileNotFoundError as exc:
        raise MediaError("FFmpeg is not installed on the server.") from exc
    if result.returncode != 0:
        # FFmpeg output names server paths: log it, keep the user-facing message clean.
        logger.warning("%s: %s", error_message, result.stderr.decode(errors="replace").strip()[-2000:])
        raise MediaError(f"{error_message}. The file may be corrupt or use an unsupported codec.")
    return result.stdout


def check_ffmpeg() -> bool:
    return shutil.which("ffmpeg") is not None and shutil.which("ffprobe") is not None


def probe(path: Path) -> MediaInfo:
    raw = _run(
        [FFPROBE, "-v", "error", "-print_format", "json", "-show_streams", "-show_format", str(path)],
        "Could not read this media file",
    )
    data = json.loads(raw or b"{}")
    streams = data.get("streams", [])
    audio = next((s for s in streams if s.get("codec_type") == "audio"), None)
    video = next(
        (
            s
            for s in streams
            if s.get("codec_type") == "video" and not s.get("disposition", {}).get("attached_pic")
        ),
        None,
    )
    duration = data.get("format", {}).get("duration")
    return MediaInfo(
        duration=float(duration) if duration else None,
        has_audio=audio is not None,
        has_video=video is not None,
        sample_rate=int(audio.get("sample_rate", 48000)) if audio else 48000,
        channels=min(MAX_CHANNELS, int(audio.get("channels", 1))) if audio else 1,
        video_codec=video.get("codec_name") if video else None,
    )


def decode_audio(path: Path, info: MediaInfo) -> np.ndarray:
    """Decode the first audio stream to float32 shaped (channels, samples)."""
    raw = _run(
        [
            FFMPEG, "-v", "error", "-i", str(path),
            "-map", "0:a:0", "-vn",
            "-ac", str(info.channels), "-ar", str(info.sample_rate),
            "-f", "f32le", "-acodec", "pcm_f32le", "pipe:1",
        ],
        "Could not decode the audio track",
    )
    samples = np.frombuffer(raw, dtype="<f4")
    usable = samples.size - samples.size % info.channels
    return samples[:usable].reshape(-1, info.channels).T.copy()


def write_wav(path: Path, audio: np.ndarray, sr: int, codec: str = "pcm_s24le") -> None:
    """Write float audio to WAV through FFmpeg (24-bit by default)."""
    channels = audio.shape[0]
    interleaved = np.ascontiguousarray(audio.T, dtype="<f4").tobytes()
    try:
        result = subprocess.run(
            [
                FFMPEG, "-v", "error", "-y",
                "-f", "f32le", "-ar", str(sr), "-ac", str(channels), "-i", "pipe:0",
                "-c:a", codec, str(path),
            ],
            input=interleaved,
            capture_output=True,
            check=False,
        )
    except FileNotFoundError as exc:
        raise MediaError("FFmpeg is not installed on the server.") from exc
    if result.returncode != 0:
        raise MediaError("Could not write the cleaned audio.")


AUDIO_ENCODERS = {
    "wav": (".wav", ["-c:a", "pcm_s24le"]),
    "mp3": (".mp3", ["-c:a", "libmp3lame", "-b:a", "320k"]),
    "aac": (".m4a", ["-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart"]),
}


def encode_audio(clean_wav: Path, out_base: Path, fmt: str) -> Path:
    ext, codec_args = AUDIO_ENCODERS[fmt]
    out = out_base.with_suffix(ext)
    if fmt == "wav":
        shutil.copyfile(clean_wav, out)
        return out
    _run([FFMPEG, "-v", "error", "-y", "-i", str(clean_wav), *codec_args, str(out)], "Could not encode audio")
    return out


def _mux_video(source: Path, clean_wav: Path, out: Path, video_args: list[str], audio_args: list[str]) -> None:
    _run(
        [
            FFMPEG, "-v", "error", "-y",
            "-i", str(source), "-i", str(clean_wav),
            "-map", "0:v:0", "-map", "1:a:0",
            *video_args, *audio_args,
            "-shortest", str(out),
        ],
        "Could not build the cleaned video",
    )


def encode_mp4(source: Path, clean_wav: Path, out: Path, video_codec: str | None) -> Path:
    """H.264 + AAC MP4. The video stream is copied untouched when the browser can already play it."""
    audio_args = ["-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart"]
    if video_codec in BROWSER_VIDEO_CODECS:
        try:
            tag = ["-tag:v", "hvc1"] if video_codec == "hevc" else []
            _mux_video(source, clean_wav, out, ["-c:v", "copy", *tag], audio_args)
            return out
        except MediaError:
            pass  # fall through to a re-encode
    _mux_video(
        source, clean_wav, out,
        ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p"],
        audio_args,
    )
    return out


def encode_mov(source: Path, clean_wav: Path, out: Path) -> Path:
    """ProRes 422 + 24-bit PCM MOV for editing workflows."""
    _mux_video(
        source, clean_wav, out,
        ["-c:v", "prores_ks", "-profile:v", "2", "-pix_fmt", "yuv422p10le"],
        ["-c:a", "pcm_s24le"],
    )
    return out


def encode_audio_preview(clean_wav: Path, out: Path) -> Path:
    _run(
        [FFMPEG, "-v", "error", "-y", "-i", str(clean_wav), "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", str(out)],
        "Could not build the audio preview",
    )
    return out
