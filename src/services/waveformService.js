/**
 * Web Audio API waveform analysis service.
 * Decodes real PCM samples when supported by the browser and computes normalized peaks.
 */

function getAudioContextConstructor() {
  return window.AudioContext || window.webkitAudioContext || null;
}

/**
 * Decodes uploaded audio/video file via Web Audio API and extracts real PCM peaks & specs.
 */
export async function analyzeMediaWaveform(file, targetBins = 220) {
  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx) {
    return {
      decoded: false,
      peaks: null,
      audioStats: null,
      reason: 'Web Audio API is unavailable in this browser.',
    };
  }

  let audioCtx;
  try {
    const arrayBuffer = await file.arrayBuffer();
    audioCtx = new AudioCtx();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);

    const channelData = audioBuffer.getChannelData(0);
    const totalSamples = channelData.length;
    const bins = Math.min(targetBins, Math.max(60, totalSamples));
    const blockSize = Math.max(1, Math.floor(totalSamples / bins));

    const peaks = new Array(bins);
    let globalMax = 0;

    for (let i = 0; i < bins; i += 1) {
      const start = i * blockSize;
      const end = Math.min(totalSamples, start + blockSize);
      let maxAmp = 0;
      for (let j = start; j < end; j += 1) {
        const abs = Math.abs(channelData[j]);
        if (abs > maxAmp) maxAmp = abs;
      }
      peaks[i] = Number(maxAmp.toFixed(4));
      if (maxAmp > globalMax) globalMax = maxAmp;
    }

    const peakDbfs =
      globalMax > 0 ? Number((20 * Math.log10(globalMax)).toFixed(1)) : Number('-Infinity');

    return {
      decoded: true,
      peaks,
      audioStats: {
        sampleRate: audioBuffer.sampleRate,
        channels: audioBuffer.numberOfChannels,
        duration: audioBuffer.duration,
        peakDbfs: Number.isFinite(peakDbfs) ? `${peakDbfs} dBFS` : '-∞ dBFS',
      },
      reason: null,
    };
  } catch {
    return {
      decoded: false,
      peaks: null,
      audioStats: null,
      reason:
        'Browser audio decoder could not extract PCM peaks from this container or codec. Real waveform requires browser-decodable audio or backend DSP analysis.',
    };
  } finally {
    if (audioCtx && typeof audioCtx.close === 'function') {
      audioCtx.close().catch(() => {});
    }
  }
}

/**
 * Generates a deterministic DEMO preview waveform from real original peaks.
 * Clearly labeled in UI as a demo simulation, never genuine DSP output.
 */
export function buildDemoEnhancedPeaks(
  originalPeaks,
  { mode, adaptiveSettings, gateSettings, quickOptions }
) {
  if (!Array.isArray(originalPeaks) || originalPeaks.length === 0) {
    return null;
  }

  const maxPeak = Math.max(...originalPeaks, 0.001);
  const boostFactor =
    (quickOptions.voiceIsolation ? 0.08 : 0) +
    (quickOptions.deReverb ? 0.05 : 0) +
    (quickOptions.windRemoval ? 0.06 : 0);

  if (mode === 'gate') {
    const thresholdLinear = Math.pow(10, gateSettings.thresholdDb / 20);
    const attenuation = Math.max(0.08, 0.32 - boostFactor);

    return originalPeaks.map((amp) => {
      const normalized = amp / maxPeak;
      if (amp < thresholdLinear) {
        return Number((amp * attenuation).toFixed(4));
      }
      return Number(Math.min(1, amp * (0.95 + normalized * 0.04)).toFixed(4));
    });
  }

  // Adaptive Noise Reduction demo envelope
  const intensityRatio = adaptiveSettings.suppressionIntensity / 100;
  const preservationRatio = adaptiveSettings.voicePreservation / 100;
  const floorCut = Math.min(0.88, intensityRatio * 0.72 + boostFactor);
  const speechKnee = 0.28;

  return originalPeaks.map((amp) => {
    const normalized = amp / maxPeak;
    if (normalized < speechKnee) {
      const scaled = amp * (1 - floorCut);
      return Number(Math.max(0.004, scaled).toFixed(4));
    }
    const preserveGain = 0.88 + preservationRatio * 0.12;
    return Number(Math.min(1, amp * preserveGain).toFixed(4));
  });
}
