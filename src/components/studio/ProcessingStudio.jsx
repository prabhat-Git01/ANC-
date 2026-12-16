import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  FileJson,
  Info,
  Pause,
  Play,
  RefreshCw,
  Sliders,
} from 'lucide-react';
import { Button } from '../common/Button';
import { StudioHeader } from './StudioHeader';
import { MediaPreview } from './MediaPreview';
import { AiNoiseControls } from '../controls/AiNoiseControls';
import { ExportControls } from '../controls/ExportControls';
import { useAudioPlayback } from '../../hooks/useAudioPlayback';
import { formatFileSize } from '../../utils/formatFileSize';
import {
  checkBackendHealth,
  createProcessingPayload,
  deleteProcessingJob,
  EXPORT_FORMATS_BY_MEDIA,
  runProcessingJob,
} from '../../services/processingService';

const DEFAULT_AI = {
  attenuationLimitDb: 100,
  postFilter: false,
};

// The studio is AI-only. The adaptive (MMSE-LSA) engine is kept solely as an automatic
// fallback for machines where the DeepFilterNet binary is not installed.
const DEFAULT_ADAPTIVE = {
  suppressionIntensity: 68,
  voicePreservation: 78,
  spectralSmoothing: 45,
};

const DEFAULT_GATE = {
  thresholdDb: -42,
  attackMs: 12,
  releaseMs: 180,
};

const MODE_PANELS = {
  ai: {
    title: 'AI Noise Removal',
    tag: 'AUTOMATIC',
    help: 'Detects and removes background noise, hum, hiss and wind automatically. Lower Max Noise Reduction only if the voice sounds too dry.',
  },
  adaptive: {
    title: 'Noise Removal',
    tag: 'STANDARD ENGINE',
    help: 'The AI engine is not installed, so standard noise reduction is used instead. Run backend/scripts/install_deepfilter.sh and restart the backend for AI noise removal.',
  },
};

// Voice Isolation defaults off: measured to slightly reduce quality on top of AI Noise Removal.
const DEFAULT_QUICK_OPTIONS = {
  voiceIsolation: false,
  deReverb: false,
  windRemoval: false,
};

export function ProcessingStudio({
  file,
  objectUrl,
  mediaKind,
  extension,
  metadata,
  onReplaceFile,
  onRemoveFile,
}) {
  const [mode, setMode] = useState('ai');
  const [aiSettings, setAiSettings] = useState(DEFAULT_AI);
  const [outputFormat, setOutputFormat] = useState(
    mediaKind === 'video'
      ? EXPORT_FORMATS_BY_MEDIA.video[0].id
      : EXPORT_FORMATS_BY_MEDIA.audio[0].id
  );

  const [status, setStatus] = useState('ready'); // ready | processing | completed | failed
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [processingResult, setProcessingResult] = useState(null);
  const [activeVersion, setActiveVersion] = useState('original');
  const [processedKey, setProcessedKey] = useState(null);
  const [backend, setBackend] = useState({ state: 'checking', ffmpeg: false, deepfilter: true });

  const abortControllerRef = useRef(null);
  const lastJobIdRef = useRef(null);

  const enhancedSrc = status === 'completed' ? (processingResult?.previewUrl ?? null) : null;
  const activeSrc = activeVersion === 'enhanced' && enhancedSrc ? enhancedSrc : objectUrl;
  const playback = useAudioPlayback(activeSrc, metadata.duration, objectUrl);

  const refreshBackendStatus = useCallback(async (signal) => {
    setBackend((prev) => ({ ...prev, state: 'checking' }));
    try {
      const health = await checkBackendHealth(signal);
      setBackend({
        state: health.online ? 'online' : 'offline',
        ffmpeg: health.ffmpeg,
        deepfilter: health.deepfilter,
      });
      // Fall back to the DSP engine when the DeepFilterNet binary is not installed.
      if (health.online && !health.deepfilter) {
        setMode((current) => (current === 'ai' ? 'adaptive' : current));
      }
    } catch {
      // aborted on unmount
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    refreshBackendStatus(controller.signal);
    return () => controller.abort();
  }, [refreshBackendStatus]);

  // Reset processing state when file or media kind changes
  useEffect(() => {
    abortControllerRef.current?.abort();
    setStatus('ready');
    setProgress(0);
    setProgressLabel('');
    setProcessingResult(null);
    setActiveVersion('original');
    setProcessedKey(null);
    deleteProcessingJob(lastJobIdRef.current);
    lastJobIdRef.current = null;
    setOutputFormat(
      mediaKind === 'video'
        ? EXPORT_FORMATS_BY_MEDIA.video[0].id
        : EXPORT_FORMATS_BY_MEDIA.audio[0].id
    );
  }, [file, mediaKind]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      deleteProcessingJob(lastJobIdRef.current);
    };
  }, []);

  const enhancedPeaks = status === 'completed' ? (processingResult?.enhancedPeaks ?? null) : null;
  const originalPeaks = metadata.peaks ?? processingResult?.originalPeaks ?? null;

  const currentPayload = useMemo(
    () =>
      createProcessingPayload({
        file,
        mediaKind,
        mode,
        aiSettings,
        adaptiveSettings: DEFAULT_ADAPTIVE,
        gateSettings: DEFAULT_GATE,
        quickOptions: DEFAULT_QUICK_OPTIONS,
        outputFormat,
      }),
    [file, mediaKind, mode, aiSettings, outputFormat]
  );

  const settingsKey = JSON.stringify([currentPayload.processing, currentPayload.output]);
  const settingsChanged = status === 'completed' && processedKey !== settingsKey;

  const handleStartProcessing = async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const runKey = settingsKey;
    setStatus('processing');
    setProgress(1);
    setProgressLabel('Connecting to the noise-reduction engine...');
    setActiveVersion('original');

    try {
      const result = await runProcessingJob({
        file,
        payload: currentPayload,
        signal: controller.signal,
        onProgress: (pct, label) => {
          setProgress(pct);
          setProgressLabel(label);
        },
      });
      deleteProcessingJob(lastJobIdRef.current);
      lastJobIdRef.current = result.jobId;
      setProcessingResult(result);
      setProcessedKey(runKey);
      setBackend((prev) => ({ ...prev, state: 'online' }));
      setStatus('completed');
      setActiveVersion('enhanced');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setStatus('failed');
      setProgressLabel(err?.message || 'Processing failed.');
      refreshBackendStatus();
    }
  };

  const handleCancelProcessing = () => {
    abortControllerRef.current?.abort();
    setStatus(processingResult ? 'completed' : 'ready');
    setProgress(0);
    setProgressLabel('');
  };

  const handleCompareToggle = () => {
    if (status !== 'completed') return;
    setActiveVersion((prev) => (prev === 'original' ? 'enhanced' : 'original'));
  };

  const handleDownloadClick = () => {
    if (!processingResult?.downloadUrl) return;
    const link = document.createElement('a');
    link.href = processingResult.downloadUrl;
    link.download = processingResult.downloadFilename || '';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportJobConfig = () => {
    const blob = new Blob([JSON.stringify(currentPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${file.name.replace(/\.[^/.]+$/, '')}-soundclear-preset.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const isProcessing = status === 'processing';
  const enhancedPlaying = activeVersion === 'enhanced' && Boolean(enhancedSrc);
  const canPlay = (enhancedPlaying || metadata.playable) && !playback.playbackError;
  const engineLabel =
    backend.state === 'online'
      ? backend.ffmpeg
        ? 'ENGINE ONLINE'
        : 'FFMPEG MISSING'
      : backend.state === 'offline'
        ? 'ENGINE OFFLINE'
        : 'CHECKING ENGINE';
  const modePanel = MODE_PANELS[mode];
  const engineMessage =
    backend.state === 'online'
      ? backend.ffmpeg
        ? 'Noise reduction runs on the local SoundClear engine. Files are processed on this machine and deleted after 2 hours.'
        : 'The backend is running but FFmpeg was not found on its PATH. Install FFmpeg and restart the backend.'
      : backend.state === 'offline'
        ? 'Backend not reachable. Start it with: npm run backend'
        : 'Connecting to the noise-reduction engine...';

  return (
    <section className="studio-panel" aria-label="Noise reduction processing studio">
      <StudioHeader
        file={file}
        mediaKind={mediaKind}
        extension={extension}
        duration={playback.duration || metadata.duration}
        videoWidth={metadata.videoWidth}
        videoHeight={metadata.videoHeight}
        audioStats={metadata.audioStats}
        status={status}
        onReplaceFile={onReplaceFile}
        onRemoveFile={onRemoveFile}
      />

      <div
        className={`demo-notice-strip ${backend.state === 'online' && backend.ffmpeg ? 'is-online' : ''}`}
        role="status"
      >
        <div className="demo-notice-left">
          <span className="demo-badge">{engineLabel}</span>
          <span>{engineMessage}</span>
        </div>
        {backend.state === 'offline' ? (
          <Button variant="ghost" size="sm" onClick={() => refreshBackendStatus()}>
            <RefreshCw size={12} />
            Retry
          </Button>
        ) : (
          <span
            className="mono"
            style={{
              fontSize: '0.72rem',
              color: 'var(--text-secondary)',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {backend.deepfilter ? 'AI noise removal engine' : 'Standard noise reduction engine'}
          </span>
        )}
      </div>

      <div className="studio-grid">
        <MediaPreview
          mediaKind={mediaKind}
          mediaSrc={activeSrc}
          metadata={metadata}
          originalPeaks={originalPeaks}
          canPlay={canPlay}
          playback={playback}
          activeVersion={activeVersion}
          onChangeVersion={setActiveVersion}
          enhancedPeaks={enhancedPeaks}
          processingStatus={status}
        />

        <aside className="studio-sidebar" aria-label="Processing controls">
          <div className="control-group">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span className="control-group-title">{modePanel.title}</span>
              <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                {modePanel.tag}
              </span>
            </div>

            {mode === 'ai' && (
              <AiNoiseControls
                settings={aiSettings}
                onChange={setAiSettings}
                disabled={isProcessing}
              />
            )}

            <p style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{modePanel.help}</p>
          </div>

          <ExportControls
            mediaKind={mediaKind}
            selectedFormat={outputFormat}
            onSelectFormat={setOutputFormat}
            disabled={isProcessing}
          />

          <div className="control-group" style={{ gap: '8px' }}>
            {isProcessing && (
              <div
                style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}
                aria-live="polite"
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.75rem',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <span>{progressLabel}</span>
                  <span className="mono">{progress}%</span>
                </div>
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="progress-fill" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            {status === 'failed' && progressLabel && (
              <div
                className="alert-banner alert-warning"
                style={{ marginTop: 0, fontSize: '0.76rem' }}
                role="alert"
              >
                {progressLabel}
              </div>
            )}

            {status === 'completed' && processingResult?.notice && (
              <div
                className="alert-banner alert-info"
                style={{ marginTop: 0, fontSize: '0.76rem' }}
              >
                <Info size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  {settingsChanged
                    ? 'Settings changed since the last run. Re-run processing to hear them.'
                    : processingResult.notice}
                </span>
              </div>
            )}

            {isProcessing ? (
              <Button variant="secondary" size="lg" fullWidth onClick={handleCancelProcessing}>
                Cancel Processing
              </Button>
            ) : (
              <Button variant="primary" size="lg" fullWidth onClick={handleStartProcessing}>
                <Sliders size={15} />
                {status === 'completed' ? 'Re-run Processing' : 'Start Processing'}
              </Button>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <Button
                variant="secondary"
                size="md"
                disabled={!canPlay}
                onClick={playback.togglePlay}
              >
                {playback.isPlaying ? <Pause size={14} /> : <Play size={14} />}
                {playback.isPlaying ? 'Pause' : 'Play / Preview'}
              </Button>

              <Button
                variant="secondary"
                size="md"
                disabled={status !== 'completed'}
                onClick={handleCompareToggle}
              >
                <ArrowLeftRight size={14} />
                Compare Audio
              </Button>
            </div>

            <Button
              variant="secondary"
              size="md"
              fullWidth
              disabled={status !== 'completed' || !processingResult?.downloadUrl}
              onClick={handleDownloadClick}
              title={
                status === 'completed'
                  ? processingResult?.downloadFilename
                  : 'Run Start Processing first'
              }
            >
              <Download size={14} />
              {status === 'completed' && processingResult
                ? `Download Clean ${processingResult.outputFormat.toUpperCase()} (${formatFileSize(processingResult.outputSizeBytes)})`
                : 'Download Clean File'}
            </Button>

            <Button variant="ghost" size="sm" fullWidth onClick={handleExportJobConfig}>
              <FileJson size={13} />
              Export Processing Config (.json)
            </Button>
          </div>
        </aside>
      </div>
    </section>
  );
}
