/**
 * Processing adapter layer.
 * Uploads media to the SoundClear backend (backend/app/main.py), polls the job,
 * and returns URLs for the cleaned preview and download.
 */

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const POLL_INTERVAL_MS = 400;
const UPLOAD_SHARE = 25; // percent of the progress bar used by the upload

export function apiUrl(path) {
  return `${API_BASE}${path}`;
}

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
  ai: {
    id: 'ai',
    label: 'AI Noise Removal',
    shortDesc:
      'Neural network trained on speech. Removes steady and sudden noise (wind, clicks, traffic) while keeping the voice natural.',
  },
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
  aiSettings,
  adaptiveSettings,
  gateSettings,
  quickOptions,
  outputFormat,
}) {
  const parametersByMode = {
    ai: aiSettings,
    adaptive: adaptiveSettings,
    gate: gateSettings,
  };

  return {
    engineMode: 'soundclear-backend',
    input: {
      filename: file?.name ?? null,
      sizeBytes: file?.size ?? 0,
      mimeType: file?.type || 'unknown',
      mediaKind,
    },
    processing: {
      method: mode,
      parameters: { ...parametersByMode[mode] },
      enhancements: { ...quickOptions },
    },
    output: {
      format: outputFormat,
    },
    createdAt: new Date().toISOString(),
  };
}

function abortError() {
  return new DOMException('Processing cancelled', 'AbortError');
}

async function readError(response, fallback) {
  try {
    const body = await response.json();
    return body?.detail || body?.error || fallback;
  } catch {
    return fallback;
  }
}

/**
 * Checks whether the backend engine is reachable.
 * Resolves to { online, ffmpeg, deepfilter, maxUploadBytes }.
 */
export async function checkBackendHealth(signal) {
  try {
    const response = await fetch(apiUrl('/api/health'), { signal, cache: 'no-store' });
    if (!response.ok) return { online: false, ffmpeg: false, deepfilter: false };
    const body = await response.json();
    return {
      online: true,
      ffmpeg: Boolean(body.ffmpeg),
      deepfilter: Boolean(body.deepfilter),
      maxUploadBytes: body.maxUploadBytes,
    };
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    return { online: false, ffmpeg: false, deepfilter: false };
  }
}

/** Deletes a finished job and its files on the backend. Errors are ignored. */
export function deleteProcessingJob(jobId) {
  if (!jobId) return;
  fetch(apiUrl(`/api/jobs/${jobId}`), { method: 'DELETE' }).catch(() => {});
}

function uploadMedia({ file, payload, onProgress, signal }) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }

    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('config', JSON.stringify(payload));

    const onAbort = () => xhr.abort();
    signal?.addEventListener('abort', onAbort, { once: true });
    const done = () => signal?.removeEventListener('abort', onAbort);

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      const pct = Math.round((event.loaded / event.total) * UPLOAD_SHARE);
      onProgress?.(Math.max(1, pct), `Uploading ${file.name}...`);
    };
    xhr.onload = () => {
      done();
      let body = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // handled below
      }
      if (xhr.status >= 200 && xhr.status < 300 && body?.jobId) {
        resolve(body);
      } else {
        reject(new Error(body?.detail || `Upload failed (HTTP ${xhr.status}).`));
      }
    };
    xhr.onerror = () => {
      done();
      reject(new Error('Could not reach the SoundClear backend. Is it running on port 8000?'));
    };
    xhr.onabort = () => {
      done();
      reject(abortError());
    };

    xhr.open('POST', apiUrl('/api/jobs'));
    xhr.send(form);
  });
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(abortError());
      },
      { once: true }
    );
  });
}

/**
 * Uploads the file, runs noise reduction on the backend, and resolves with the result:
 * { jobId, previewUrl, downloadUrl, downloadFilename, enhancedPeaks, originalPeaks, ... }
 */
export async function runProcessingJob({ file, payload, onProgress, signal }) {
  onProgress?.(1, 'Uploading media to the noise-reduction engine...');
  const created = await uploadMedia({ file, payload, onProgress, signal });
  const jobId = created.jobId;

  try {
    for (;;) {
      if (signal?.aborted) throw abortError();
      const response = await fetch(apiUrl(`/api/jobs/${jobId}`), { signal, cache: 'no-store' });
      if (!response.ok) {
        throw new Error(await readError(response, `Job status failed (HTTP ${response.status}).`));
      }
      const job = await response.json();
      const pct = Math.round(UPLOAD_SHARE + (job.progress / 100) * (100 - UPLOAD_SHARE));
      onProgress?.(Math.min(99, pct), job.stage);

      if (job.status === 'completed') {
        onProgress?.(100, job.stage);
        const result = job.result;
        return {
          status: 'completed',
          jobId,
          previewUrl: apiUrl(result.previewUrl),
          downloadUrl: apiUrl(result.downloadUrl),
          downloadFilename: result.downloadFilename,
          outputFormat: result.outputFormat,
          outputSizeBytes: result.outputSizeBytes,
          enhancedPeaks: result.enhancedPeaks,
          originalPeaks: result.originalPeaks,
          payload,
          completedAt: new Date().toISOString(),
          notice: `Noise reduction complete. ${job.stage}`,
        };
      }
      if (job.status === 'failed' || job.status === 'cancelled') {
        throw new Error(job.error || 'Processing failed on the backend.');
      }
      await wait(POLL_INTERVAL_MS, signal);
    }
  } catch (err) {
    if (err?.name === 'AbortError') deleteProcessingJob(jobId);
    throw err;
  }
}
