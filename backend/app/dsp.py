"""Noise-reduction DSP chain.

Audio is handled as float32 arrays shaped (channels, samples) in the range [-1, 1].
The chain runs in this order:

    wind removal (high-pass) -> noise reduction (AI, adaptive or gate)
    -> de-reverb -> voice isolation -> clip protection
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Callable

import numpy as np
from scipy import signal, special
from scipy.ndimage import minimum_filter1d, uniform_filter1d

from . import deepfilter
from .deepfilter import AISettings

ProgressFn = Callable[[float, str], None]


@dataclass(frozen=True)
class AdaptiveSettings:
    suppression_intensity: float = 68  # 0-100: how much of the detected noise is removed
    voice_preservation: float = 78  # 0-100: how cautious the noise detector is
    spectral_smoothing: float = 45  # 0-100: mask smoothing, trades detail for fewer artifacts


@dataclass(frozen=True)
class GateSettings:
    threshold_db: float = -42
    attack_ms: float = 12
    release_ms: float = 180


@dataclass(frozen=True)
class Enhancements:
    voice_isolation: bool = False
    de_reverb: bool = False
    wind_removal: bool = False


def _clamp(value: float, low: float, high: float) -> float:
    return float(min(high, max(low, value)))


# ---------------------------------------------------------------------------
# Filters
# ---------------------------------------------------------------------------


def wind_removal(audio: np.ndarray, sr: int) -> np.ndarray:
    """Steep zero-phase high-pass that removes low-frequency wind rumble."""
    cutoff = min(100.0, sr * 0.45)
    sos = signal.butter(6, cutoff, btype="highpass", fs=sr, output="sos")
    return signal.sosfiltfilt(sos, audio, axis=-1).astype(np.float32)


def voice_isolation(audio: np.ndarray, sr: int, out_of_band_gain_db: float = -12.0) -> np.ndarray:
    """Keep the 85 Hz - 8 kHz voice band and attenuate everything outside it.

    Zero-phase filtering keeps the band and its complement phase-aligned, so
    recombining them does not comb-filter the signal.
    """
    high = min(8000.0, sr * 0.45)
    sos = signal.butter(4, [85.0, high], btype="bandpass", fs=sr, output="sos")
    in_band = signal.sosfiltfilt(sos, audio, axis=-1)
    out_of_band = audio - in_band
    gain = 10 ** (out_of_band_gain_db / 20)
    return (in_band + gain * out_of_band).astype(np.float32)


# ---------------------------------------------------------------------------
# Adaptive noise reduction
# ---------------------------------------------------------------------------


def adaptive_noise_reduction(audio: np.ndarray, sr: int, settings: AdaptiveSettings) -> np.ndarray:
    """MMSE log-spectral amplitude estimator (Ephraim & Malah) with adaptive noise tracking.

    The noise floor is tracked per frequency with minimum statistics over a
    1.5 s window, so it follows both steady noise (hiss, hum, fans) and noise
    that changes over time (traffic, HVAC cycling), capped at 6 dB above the
    recording's quiet floor so sustained speech is not treated as noise.

    Slider mapping:
      suppression_intensity -> noise over-subtraction and the maximum attenuation (-6 to -30 dB)
      voice_preservation    -> less over-subtraction inside the 300 Hz - 3.4 kHz speech band
      spectral_smoothing    -> decision-directed smoothing and across-frequency gain smoothing,
                               which reduce "musical noise" artifacts
    """
    intensity = _clamp(settings.suppression_intensity, 0, 100) / 100
    preservation = _clamp(settings.voice_preservation, 0, 100) / 100
    smoothing = _clamp(settings.spectral_smoothing, 0, 100) / 100
    if intensity <= 0:
        return audio

    n_fft = 2048 if sr > 24000 else 1024
    hop = n_fft // 4
    gain_floor = 10 ** (-(6 + 24 * intensity) / 20)
    over_base = 0.6 + 1.4 * intensity
    alpha = 0.92 + 0.06 * smoothing
    xi_min = 10 ** (-25 / 10)
    min_window = max(3, int(1.5 * sr / hop))
    init_frames = max(1, int(0.25 * sr / hop))
    freq_kernel = 1 + int(4 * smoothing)
    minstat_bias = 2.4  # measured: mean noise power / smoothed running minimum

    out = np.empty_like(audio, dtype=np.float32)
    for ch in range(audio.shape[0]):
        freqs, _, spec = signal.stft(audio[ch], fs=sr, nperseg=n_fft, noverlap=n_fft - hop)
        power = np.abs(spec) ** 2

        init = np.mean(power[:, :init_frames], axis=-1, keepdims=True)
        smoothed, _ = signal.lfilter([0.15], [1, -0.85], power, axis=-1, zi=0.85 * init)
        running_min = minimum_filter1d(smoothed, size=min_window, axis=-1, mode="nearest")
        voice_band = ((freqs >= 300) & (freqs <= 3400)).astype(np.float64)
        over = over_base * (1 - 0.45 * preservation * voice_band)[:, None]
        tracked = uniform_filter1d(running_min, size=max(3, min_window // 4), axis=-1, mode="nearest")
        # Continuous speech with no pauses would otherwise be mistaken for noise:
        # never let the tracked floor rise more than 6 dB above the recording's quiet floor.
        quiet_floor = np.percentile(smoothed, 5, axis=-1, keepdims=True)
        noise = np.minimum(tracked, quiet_floor * 4) * minstat_bias
        noise = np.maximum(noise * over, 1e-12)

        gamma = power / noise
        gains = np.empty_like(power)
        prev_gain = np.ones(power.shape[0])
        prev_gamma = np.ones(power.shape[0])
        for i in range(power.shape[1]):
            g = gamma[:, i]
            xi = alpha * prev_gain**2 * prev_gamma + (1 - alpha) * np.maximum(g - 1, 0)
            xi = np.maximum(xi, xi_min)
            v = np.maximum(xi * g / (1 + xi), 1e-8)
            gain = np.minimum(xi / (1 + xi) * np.exp(0.5 * special.exp1(v)), 1.0)
            gains[:, i] = gain
            prev_gain, prev_gamma = gain, g

        if freq_kernel > 1:
            gains = uniform_filter1d(gains, size=freq_kernel, axis=0)
        gains = np.maximum(gains, gain_floor)

        _, y = signal.istft(spec * gains, fs=sr, nperseg=n_fft, noverlap=n_fft - hop)
        out[ch] = _fit_length(y, audio.shape[-1])
    return out


def _fit_length(y: np.ndarray, length: int) -> np.ndarray:
    return y[:length] if y.size >= length else np.pad(y, (0, length - y.size))


# ---------------------------------------------------------------------------
# Noise gate
# ---------------------------------------------------------------------------


def noise_gate(audio: np.ndarray, sr: int, settings: GateSettings, floor_db: float = -60.0) -> np.ndarray:
    """Linked-channel gate with attack/release smoothing and a short hold."""
    threshold = 10 ** (_clamp(settings.threshold_db, -90, 0) / 20)
    floor = 10 ** (floor_db / 20)
    hop = max(1, int(sr * 0.001))  # 1 ms control rate
    window = max(hop, int(sr * 0.005))  # 5 ms RMS window

    mono = np.mean(audio, axis=0)
    power = np.convolve(mono.astype(np.float64) ** 2, np.ones(window) / window, mode="same")
    envelope = np.sqrt(power[::hop])

    target = np.where(envelope >= threshold, 1.0, floor)

    # Hold the gate open briefly so word endings are not chopped.
    hold_frames = max(1, int(0.03 * sr / hop))
    open_frames = np.convolve((target == 1.0).astype(np.float64), np.ones(hold_frames), mode="full")[: target.size]
    target = np.where(open_frames > 0, 1.0, floor)

    frame_rate = sr / hop
    attack_coef = np.exp(-1.0 / max(1e-3, settings.attack_ms / 1000 * frame_rate))
    release_coef = np.exp(-1.0 / max(1e-3, settings.release_ms / 1000 * frame_rate))

    gains = np.empty_like(target)
    g = target[0]
    for i, t in enumerate(target):
        coef = attack_coef if t > g else release_coef
        g = coef * g + (1 - coef) * t
        gains[i] = g

    sample_gain = np.interp(np.arange(audio.shape[-1]), np.arange(gains.size) * hop, gains)
    return (audio * sample_gain.astype(np.float32)).astype(np.float32)


# ---------------------------------------------------------------------------
# De-reverb
# ---------------------------------------------------------------------------


def de_reverb(audio: np.ndarray, sr: int, rt60: float = 0.5, late_delay_s: float = 0.05) -> np.ndarray:
    """Late-reverberation suppression by spectral subtraction (Lebart et al.).

    The late reverb power at each frame is predicted from the power one
    "late delay" earlier, decayed by the room's RT60, and subtracted.
    """
    n_fft = 1024 if sr > 24000 else 512
    hop = n_fft // 4
    delay_frames = max(1, int(round(late_delay_s * sr / hop)))
    decay = np.exp(-2 * (3 * np.log(10) / rt60) * late_delay_s)

    out = np.empty_like(audio)
    for ch in range(audio.shape[0]):
        _, _, spec = signal.stft(audio[ch], fs=sr, nperseg=n_fft, noverlap=n_fft - hop)
        power = np.abs(spec) ** 2
        smoothed = signal.lfilter([0.3], [1, -0.7], power, axis=-1)  # temporal smoothing
        late = np.zeros_like(power)
        late[:, delay_frames:] = decay * smoothed[:, :-delay_frames]
        gain = np.sqrt(np.maximum(1 - late / np.maximum(power, 1e-12), 0.1**2))
        gain = signal.lfilter([0.5], [1, -0.5], gain, axis=-1)  # avoid gain flutter
        _, y = signal.istft(spec * gain, fs=sr, nperseg=n_fft, noverlap=n_fft - hop)
        out[ch] = _fit_length(y, audio.shape[-1])
    return out.astype(np.float32)


# ---------------------------------------------------------------------------
# Chain
# ---------------------------------------------------------------------------


def process(
    audio: np.ndarray,
    sr: int,
    mode: str,
    adaptive: AdaptiveSettings,
    gate: GateSettings,
    enhancements: Enhancements,
    on_progress: ProgressFn | None = None,
    ai: AISettings | None = None,
) -> np.ndarray:
    report = on_progress or (lambda _p, _l: None)
    out = audio.astype(np.float32, copy=True)

    if enhancements.wind_removal:
        report(0.05, "Removing low-frequency wind rumble...")
        out = wind_removal(out, sr)

    if mode == "ai":
        report(0.1, "Removing noise with AI...")
        out = deepfilter.denoise(
            out,
            sr,
            ai or AISettings(),
            lambda fraction: report(0.1 + 0.62 * fraction, "Removing noise with AI..."),
        )
    elif mode == "gate":
        report(0.2, "Applying noise gate...")
        out = noise_gate(out, sr, gate)
    else:
        report(0.2, "Tracking noise floor and suppressing noise...")
        out = adaptive_noise_reduction(out, sr, adaptive)

    if enhancements.de_reverb:
        report(0.75, "Suppressing late room reverberation...")
        out = de_reverb(out, sr)

    if enhancements.voice_isolation:
        report(0.88, "Isolating voice band...")
        out = voice_isolation(out, sr)

    peak = float(np.max(np.abs(out))) if out.size else 0.0
    if peak > 0.999:
        out *= 0.999 / peak

    report(1.0, "Noise reduction complete.")
    return out


def compute_peaks(audio: np.ndarray, bins: int = 220) -> list[float]:
    """Waveform peaks matching the frontend's analyzeMediaWaveform (channel 0, max-abs per bin)."""
    channel = audio[0] if audio.ndim > 1 else audio
    total = channel.size
    if total == 0:
        return []
    bins = min(bins, max(60, total))
    block = max(1, total // bins)
    usable = channel[: block * bins] if block * bins <= total else np.pad(channel, (0, block * bins - total))
    peaks = np.abs(usable.reshape(bins, block)).max(axis=1)
    return [round(float(p), 4) for p in peaks]
