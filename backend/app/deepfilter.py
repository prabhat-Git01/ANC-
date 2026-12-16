"""DeepFilterNet3 neural noise suppression via the official `deep-filter` binary.

The binary (Rust, model embedded) comes from the DeepFilterNet GitHub releases:
run `backend/scripts/install_deepfilter.sh` to download it into `backend/bin/`.
It only accepts 48 kHz 16-bit or float WAV, so audio is resampled around it.
"""

from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
import time
from dataclasses import dataclass
from math import gcd
from pathlib import Path
from typing import Callable

import numpy as np
from scipy import signal

from . import media

MODEL_SAMPLE_RATE = 48000
# Measured ~0.06x real time on Apple Silicon; used only to estimate progress.
EXPECTED_REALTIME_FACTOR = 0.08
BACKEND_DIR = Path(__file__).resolve().parent.parent


@dataclass(frozen=True)
class AISettings:
    attenuation_limit_db: float = 100  # 100 = remove all noise it detects
    post_filter: bool = False


def find_binary() -> str | None:
    candidates = [
        os.environ.get("SOUNDCLEAR_DEEPFILTER_BIN"),
        str(BACKEND_DIR / "bin" / "deep-filter"),
        shutil.which("deep-filter"),
    ]
    for candidate in candidates:
        if candidate and Path(candidate).is_file() and os.access(candidate, os.X_OK):
            return candidate
    return None


def is_available() -> bool:
    return find_binary() is not None


def _resample(audio: np.ndarray, src: int, dst: int) -> np.ndarray:
    if src == dst:
        return audio
    g = gcd(src, dst)
    return signal.resample_poly(audio, dst // g, src // g, axis=-1).astype(np.float32)


def denoise(
    audio: np.ndarray,
    sr: int,
    settings: AISettings,
    on_progress: Callable[[float], None] | None = None,
) -> np.ndarray:
    """Run DeepFilterNet3 on (channels, samples) audio and return the same shape.

    `on_progress` receives an estimated fraction; it may raise to cancel, which
    stops the subprocess.
    """
    binary = find_binary()
    if binary is None:
        raise media.MediaError(
            "The AI noise-removal engine is not installed. Run backend/scripts/install_deepfilter.sh and restart the backend."
        )

    length = audio.shape[-1]
    model_input = _resample(audio, sr, MODEL_SAMPLE_RATE)
    atten = float(min(100.0, max(0.0, settings.attenuation_limit_db)))

    with tempfile.TemporaryDirectory(prefix="soundclear-df-") as tmp:
        tmp_dir = Path(tmp)
        in_path = tmp_dir / "input.wav"
        out_dir = tmp_dir / "out"
        media.write_wav(in_path, model_input, MODEL_SAMPLE_RATE, codec="pcm_f32le")

        args = [binary, "--compensate-delay", "--atten-lim-db", f"{atten:g}", "-o", str(out_dir)]
        if settings.post_filter:
            args.append("--pf")
        args.append(str(in_path))

        expected = max(1.0, model_input.shape[-1] / MODEL_SAMPLE_RATE * EXPECTED_REALTIME_FACTOR)
        started = time.monotonic()
        proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        try:
            while proc.poll() is None:
                if on_progress:
                    on_progress(min(0.95, (time.monotonic() - started) / expected))
                time.sleep(0.25)
        finally:
            if proc.poll() is None:
                proc.kill()
                proc.wait()
        stderr = proc.stderr.read().decode(errors="replace") if proc.stderr else ""
        if proc.returncode != 0:
            media.logger.warning("deep-filter failed: %s", stderr[-2000:])
            raise media.MediaError("The AI noise-removal engine could not process this audio.")

        out_path = out_dir / in_path.name
        info = media.probe(out_path)
        cleaned = media.decode_audio(out_path, info)

    if cleaned.shape[0] != audio.shape[0]:
        cleaned = np.repeat(cleaned[:1], audio.shape[0], axis=0)
    cleaned = _resample(cleaned, MODEL_SAMPLE_RATE, sr)
    if cleaned.shape[-1] >= length:
        cleaned = cleaned[:, :length]
    else:
        cleaned = np.pad(cleaned, ((0, 0), (0, length - cleaned.shape[-1])))
    return cleaned.astype(np.float32)
