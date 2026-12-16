import { useCallback, useEffect, useRef, useState } from 'react';
import { audioBufferToWav } from '../utils/wavEncoder';
import { MAX_FILE_SIZE_BYTES } from '../utils/fileValidation';

// Leave headroom under the 250 MB upload cap.
const SAFE_MAX_BYTES = MAX_FILE_SIZE_BYTES - 10 * 1024 * 1024;
const VIDEO_BITS_PER_SECOND = 2_500_000;

const AUDIO_MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/ogg;codecs=opus',
  'audio/mp4',
  'audio/webm',
];
// H.264 MP4 first: the engine can pass it through untouched and every player and editor opens it.
const VIDEO_MIME_CANDIDATES = [
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/mp4;codecs=avc1,opus',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
  'video/mp4',
];

// The studio does the noise removal, so ask the browser for the raw signal.
const RAW_AUDIO_CONSTRAINTS = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
};

export const RECORDING_SUPPORTED =
  typeof window !== 'undefined' &&
  Boolean(navigator.mediaDevices?.getUserMedia) &&
  typeof window.MediaRecorder !== 'undefined';

function pickMimeType(candidates) {
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

function timestampName() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `recording-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(
    d.getHours()
  )}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function describeMediaError(err, kind) {
  const device = kind === 'video' ? 'camera and microphone' : 'microphone';
  switch (err?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return `Access to your ${device} was blocked. Allow it from the icon in the browser's address bar, then try again.`;
    case 'NotFoundError':
    case 'OverconstrainedError':
      return `No ${device} was found. Connect one and try again.`;
    case 'NotReadableError':
      return `Your ${device} is in use by another app. Close it there and try again.`;
    default:
      return err?.message || `Could not start the ${device}.`;
  }
}

/**
 * Converts a compressed audio recording into a WAV file the whole pipeline can read.
 */
async function toWavFile(blob, baseName) {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    return new File([audioBufferToWav(decoded)], `${baseName}.wav`, { type: 'audio/wav' });
  } finally {
    context.close();
  }
}

/**
 * Starts a live input-level meter; returns a function that stops it.
 */
function startLevelMeter(mediaStream, onLevel) {
  if (!mediaStream.getAudioTracks().length) return () => {};
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  context.createMediaStreamSource(mediaStream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  let frame = null;

  const tick = () => {
    analyser.getFloatTimeDomainData(samples);
    let sum = 0;
    for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i];
    // Map roughly -60 dBFS..0 dBFS onto 0..1.
    const db = 20 * Math.log10(Math.sqrt(sum / samples.length) || 1e-8);
    onLevel(Math.max(0, Math.min(1, (db + 60) / 60)));
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(frame);
    context.close().catch(() => {});
    onLevel(0);
  };
}

/**
 * Live microphone / camera recorder.
 * status: 'idle' | 'requesting' | 'ready' | 'recording' | 'finalizing' | 'error'
 */
export function useRecorder({ kind, onComplete }) {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState(null);
  const [stream, setStream] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [limitSeconds, setLimitSeconds] = useState(null);

  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const bytesRef = useRef(0);
  const startedAtRef = useRef(0);
  const timerRef = useRef(null);
  const stopMeterRef = useRef(() => {});
  const discardRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Acquire the mic / camera whenever the kind changes; release it on change or unmount.
  useEffect(() => {
    if (!RECORDING_SUPPORTED) {
      setStatus('error');
      setError(
        'Recording needs a browser with MediaRecorder support, opened on localhost or HTTPS.'
      );
      return undefined;
    }

    let cancelled = false;
    let acquired = null;
    setStatus('requesting');
    setError(null);
    setElapsed(0);

    navigator.mediaDevices
      .getUserMedia({
        audio: RAW_AUDIO_CONSTRAINTS,
        video: kind === 'video' ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
      })
      .then((mediaStream) => {
        if (cancelled) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        acquired = mediaStream;
        setStream(mediaStream);
        stopMeterRef.current = startLevelMeter(mediaStream, setLevel);

        if (kind === 'audio') {
          const settings = mediaStream.getAudioTracks()[0]?.getSettings() ?? {};
          const bytesPerSecond = (settings.sampleRate || 48000) * (settings.channelCount || 2) * 2;
          setLimitSeconds(Math.floor(SAFE_MAX_BYTES / bytesPerSecond));
        } else {
          setLimitSeconds(null);
        }
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus('error');
        setError(describeMediaError(err, kind));
      });

    return () => {
      cancelled = true;
      discardRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      recorderRef.current = null;
      clearInterval(timerRef.current);
      stopMeterRef.current();
      stopMeterRef.current = () => {};
      if (acquired) acquired.getTracks().forEach((t) => t.stop());
      setStream(null);
    };
  }, [kind]);

  const stop = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }, []);

  const start = useCallback(() => {
    if (!stream || status !== 'ready') return;

    const mimeType = pickMimeType(kind === 'video' ? VIDEO_MIME_CANDIDATES : AUDIO_MIME_CANDIDATES);
    let recorder;
    try {
      recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        ...(kind === 'video' ? { videoBitsPerSecond: VIDEO_BITS_PER_SECOND } : {}),
      });
    } catch (err) {
      setStatus('error');
      setError(err?.message || 'This browser cannot record this kind of media.');
      return;
    }

    chunksRef.current = [];
    bytesRef.current = 0;
    discardRef.current = false;
    recorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (!event.data?.size) return;
      chunksRef.current.push(event.data);
      bytesRef.current += event.data.size;
      if (kind === 'video' && bytesRef.current >= SAFE_MAX_BYTES && recorder.state === 'recording') {
        recorder.stop();
      }
    };

    recorder.onstop = async () => {
      clearInterval(timerRef.current);
      if (discardRef.current) return;

      setStatus('finalizing');
      const type = (recorder.mimeType || mimeType || '').split(';')[0];
      const blob = new Blob(chunksRef.current, { type });
      chunksRef.current = [];
      const baseName = timestampName();

      try {
        let file;
        if (kind === 'audio') {
          file = await toWavFile(blob, baseName);
        } else {
          const extension = type.includes('mp4') ? 'mp4' : 'webm';
          file = new File([blob], `${baseName}.${extension}`, {
            type: type || `video/${extension}`,
          });
        }
        setStatus('ready');
        setElapsed(0);
        onCompleteRef.current?.(file);
      } catch (err) {
        setStatus('error');
        setError(err?.message || 'The recording could not be saved.');
      }
    };

    recorder.start(1000);
    startedAtRef.current = performance.now();
    setElapsed(0);
    setStatus('recording');

    timerRef.current = setInterval(() => {
      const seconds = (performance.now() - startedAtRef.current) / 1000;
      setElapsed(seconds);
      if (limitSeconds && seconds >= limitSeconds && recorder.state === 'recording') {
        recorder.stop();
      }
    }, 250);
  }, [kind, limitSeconds, status, stream]);

  const cancel = useCallback(() => {
    discardRef.current = true;
    stop();
    chunksRef.current = [];
    setElapsed(0);
    if (stream) setStatus('ready');
  }, [stop, stream]);

  return { status, error, stream, elapsed, level, limitSeconds, start, stop, cancel };
}
