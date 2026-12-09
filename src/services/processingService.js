/**
 * Processing adapter layer.
 * Currently executes an honest frontend-only demo simulation.
 * Replace `runProcessingJob` implementation with fetch/SSE/WebSocket calls
 * to connect a real backend audio-processing engine without modifying UI components.
 */

export const EXPORT_FORMATS_BY_MEDIA = {
  audio: [
    { id: 'wav', label: 'WAV', detail: 'Uncompressed PCM' },
    { id: 'mp3', label: 'MP3', detail: '320 kbps CBR' },
    { id: 'aac', label: 'AAC', detail: '256 kbps M4A' },
  ],
  video: [
    { id: 'mp4', label: 'MP4', detail: 'H.264 + AAC' },
    { id: 'mov', label: 'MOV', detail: 'ProRes / PCM' },
  ],
};

export const PROCESSING_MODES = {
  adaptive: {
    id: 'adaptive',
    label: 'Adaptive Noise Reduction',
    shortDesc:
      'Estimates stationary and non-stationary noise floor while preserving vocal formants.',
  },
  gate: {
    id: 'gate',
    label: 'Noise Gate',
    shortDesc:
      'Attenuates signal below a decibel threshold using configurable attack and release envelopes.',
  },
};

export function createProcessingPayload({
  file,
  mediaKind,
  mode,
  adaptiveSettings,
  gateSettings,
  quickOptions,
  outputFormat,
}) {
  return {
    engineMode: 'demo-frontend-adapter',
    input: {
      filename: file?.name ?? null,
      sizeBytes: file?.size ?? 0,
      mimeType: file?.type || 'unknown',
      mediaKind,
    },
    processing: {
      method: mode,
      parameters: mode === 'adaptive' ? { ...adaptiveSettings } : { ...gateSettings },
      enhancements: { ...quickOptions },
    },
    output: {
      format: outputFormat,
    },
    createdAt: new Date().toISOString(),
  };
}

const DEMO_STAGES = [
  { progress: 22, label: 'Inspecting media metadata & track layout (Demo)...' },
  { progress: 50, label: 'Modeling selected noise profile parameters (Demo)...' },
  { progress: 80, label: 'Generating simulated preview waveform (Demo)...' },
  { progress: 100, label: 'Demo preview ready — no backend DSP engine connected.' },
];

/**
 * Simulates processing stages in frontend demo mode.
 */
export function runDemoProcessingJob({ payload, onProgress, signal }) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Processing cancelled', 'AbortError'));
      return;
    }

    let stepIndex = 0;
    const timers = [];

    const onAbort = () => {
      timers.forEach((id) => clearTimeout(id));
      reject(new DOMException('Processing cancelled', 'AbortError'));
    };

    signal?.addEventListener('abort', onAbort, { once: true });

    const scheduleNext = () => {
      if (signal?.aborted) return;
      const stage = DEMO_STAGES[stepIndex];
      onProgress?.(stage.progress, stage.label);

      if (stepIndex === DEMO_STAGES.length - 1) {
        signal?.removeEventListener('abort', onAbort);
        resolve({
          status: 'completed',
          isDemo: true,
          canDownloadCleanedMedia: false,
          payload,
          completedAt: new Date().toISOString(),
          notice:
            'Demonstration mode complete. Original playback and waveform peaks are real; enhanced preview is a visual simulation because no backend noise-reduction engine is connected.',
        });
        return;
      }

      stepIndex += 1;
      const timerId = setTimeout(scheduleNext, 380);
      timers.push(timerId);
    };

    const initialTimer = setTimeout(scheduleNext, 180);
    timers.push(initialTimer);
  });
}
