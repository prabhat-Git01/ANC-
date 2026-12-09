/**
 * Media file object URL and native metadata extraction service.
 * Replaceable or extendable when integrating server-side ffprobe/media inspection.
 */

export const SAMPLE_RECORDINGS = [
  {
    id: 'sample-room-hum',
    label: 'Sample: Voice + 60Hz Hum (WAV)',
    filename: 'voice-room-hum-sample.wav',
    url: '/samples/voice-room-hum-sample.wav',
    description: 'Synthesized speech-cadence test signal with 60Hz room hum and broadband hiss.',
  },
  {
    id: 'sample-wind-bursts',
    label: 'Sample: Outdoor Wind Test (WAV)',
    filename: 'outdoor-wind-test-sample.wav',
    url: '/samples/outdoor-wind-test-sample.wav',
    description: 'Synthesized vocal tone bursts with low-frequency rumble and wind noise.',
  },
];

export function createMediaObjectUrl(file) {
  if (!file) return null;
  return URL.createObjectURL(file);
}

export function revokeMediaObjectUrl(url) {
  if (url && typeof url === 'string' && url.startsWith('blob:')) {
    URL.revokeObjectURL(url);
  }
}

/**
 * Extracts real browser-readable metadata (duration, dimensions, native playability).
 */
export function extractNativeMediaMetadata(objectUrl, mediaKind) {
  return new Promise((resolve) => {
    if (!objectUrl || !mediaKind) {
      resolve({
        duration: null,
        videoWidth: null,
        videoHeight: null,
        playable: false,
        error: 'No media source provided.',
      });
      return;
    }

    const element = document.createElement(mediaKind === 'video' ? 'video' : 'audio');
    element.preload = 'metadata';

    let settled = false;
    const cleanup = () => {
      element.removeEventListener('loadedmetadata', onLoaded);
      element.removeEventListener('error', onError);
      clearTimeout(timer);
      element.removeAttribute('src');
      element.load();
    };

    const finish = (result) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const onLoaded = () => {
      const duration = Number.isFinite(element.duration) ? element.duration : null;
      finish({
        duration,
        videoWidth: mediaKind === 'video' && element.videoWidth ? element.videoWidth : null,
        videoHeight: mediaKind === 'video' && element.videoHeight ? element.videoHeight : null,
        playable: true,
        error: null,
      });
    };

    const onError = () => {
      finish({
        duration: null,
        videoWidth: null,
        videoHeight: null,
        playable: false,
        error:
          'Browser could not decode this media stream natively. Preview playback may be unavailable for this codec.',
      });
    };

    const timer = setTimeout(() => {
      finish({
        duration: null,
        videoWidth: null,
        videoHeight: null,
        playable: false,
        error: 'Timed out while reading media metadata.',
      });
    }, 6000);

    element.addEventListener('loadedmetadata', onLoaded);
    element.addEventListener('error', onError);
    element.src = objectUrl;
  });
}

/**
 * Fetches a real sample WAV asset from /samples and returns a File instance.
 */
export async function fetchSampleMediaFile(sample) {
  const response = await fetch(sample.url);
  if (!response.ok) {
    throw new Error(`Unable to load sample file (${response.status}).`);
  }
  const blob = await response.blob();
  return new File([blob], sample.filename, { type: 'audio/wav' });
}
