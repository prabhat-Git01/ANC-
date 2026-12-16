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
