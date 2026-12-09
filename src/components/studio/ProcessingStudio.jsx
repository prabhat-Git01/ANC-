import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Download, FileJson, Info, Pause, Play, Sliders } from 'lucide-react';
import { Button } from '../common/Button';
import { Toggle } from '../common/Toggle';
import { StudioHeader } from './StudioHeader';
import { MediaPreview } from './MediaPreview';
import { NoiseReductionControls } from '../controls/NoiseReductionControls';
import { NoiseGateControls } from '../controls/NoiseGateControls';
import { ExportControls } from '../controls/ExportControls';
import { useAudioPlayback } from '../../hooks/useAudioPlayback';
import { buildDemoEnhancedPeaks } from '../../services/waveformService';
import {
  createProcessingPayload,
  EXPORT_FORMATS_BY_MEDIA,
  runDemoProcessingJob,
} from '../../services/processingService';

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

const DEFAULT_QUICK_OPTIONS = {
  voiceIsolation: true,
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
  const [mode, setMode] = useState('adaptive');
  const [adaptiveSettings, setAdaptiveSettings] = useState(DEFAULT_ADAPTIVE);
  const [gateSettings, setGateSettings] = useState(DEFAULT_GATE);
  const [quickOptions, setQuickOptions] = useState(DEFAULT_QUICK_OPTIONS);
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
  const [downloadNotice, setDownloadNotice] = useState(null);

  const abortControllerRef = useRef(null);
  const playback = useAudioPlayback(objectUrl, metadata.duration);

  // Reset processing state when file or media kind changes
  useEffect(() => {
    abortControllerRef.current?.abort();
    setStatus('ready');
    setProgress(0);
    setProgressLabel('');
    setProcessingResult(null);
    setActiveVersion('original');
    setDownloadNotice(null);
    setOutputFormat(
      mediaKind === 'video'
        ? EXPORT_FORMATS_BY_MEDIA.video[0].id
        : EXPORT_FORMATS_BY_MEDIA.audio[0].id
    );
  }, [file, mediaKind]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const enhancedPeaks = useMemo(() => {
    if (status !== 'completed' || !metadata.peaks) return null;
    return buildDemoEnhancedPeaks(metadata.peaks, {
      mode,
      adaptiveSettings,
      gateSettings,
      quickOptions,
    });
  }, [status, metadata.peaks, mode, adaptiveSettings, gateSettings, quickOptions]);

  const currentPayload = useMemo(
    () =>
      createProcessingPayload({
        file,
        mediaKind,
        mode,
        adaptiveSettings,
        gateSettings,
        quickOptions,
        outputFormat,
      }),
    [file, mediaKind, mode, adaptiveSettings, gateSettings, quickOptions, outputFormat]
  );

  const handleStartProcessing = async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setStatus('processing');
    setProgress(5);
    setProgressLabel('Initializing demo processing adapter...');
    setDownloadNotice(null);

    try {
      const result = await runDemoProcessingJob({
        payload: currentPayload,
        signal: controller.signal,
        onProgress: (pct, label) => {
          setProgress(pct);
          setProgressLabel(label);
        },
      });
      setProcessingResult(result);
      setStatus('completed');
      setActiveVersion('enhanced');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setStatus('failed');
      setProgressLabel(err?.message || 'Processing simulation failed.');
    }
  };

  const handleCompareToggle = () => {
    if (status !== 'completed') return;
    setActiveVersion((prev) => (prev === 'original' ? 'enhanced' : 'original'));
  };

  const handleDownloadClick = () => {
    setDownloadNotice(
      'Clean media export is unavailable in Frontend Demo Mode. Connect a backend audio-processing service (e.g. RNNoise, Demucs, or DeepFilterNet + FFmpeg) to render and download cleaned audio or video.'
    );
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

      <div className="demo-notice-strip" role="note">
        <div className="demo-notice-left">
          <span className="demo-badge">DEMO MODE</span>
          <span>
            Frontend-only workspace: file inspection, waveforms, and original playback are real.
            Noise removal requires a backend DSP engine.
          </span>
        </div>
        <span
          className="mono"
          style={{
            fontSize: '0.72rem',
            color: 'var(--text-secondary)',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          Adapter: processingService.js
        </span>
      </div>

      <div className="studio-grid">
        <MediaPreview
          mediaKind={mediaKind}
          objectUrl={objectUrl}
          metadata={metadata}
          playback={playback}
          mode={mode}
          onModeChange={setMode}
          isProcessing={isProcessing}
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
              <span className="control-group-title">
                {mode === 'adaptive' ? 'Adaptive Noise Reduction' : 'Noise Gate Parameters'}
              </span>
              <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                {mode === 'adaptive' ? 'ADAPTIVE' : 'GATE'}
              </span>
            </div>

            {mode === 'adaptive' ? (
              <NoiseReductionControls
                settings={adaptiveSettings}
                onChange={setAdaptiveSettings}
                disabled={isProcessing}
              />
            ) : (
              <NoiseGateControls
                settings={gateSettings}
                onChange={setGateSettings}
                disabled={isProcessing}
              />
            )}

            <p style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
              Controls update studio configuration state and demo preview parameters.
            </p>
          </div>

          <div className="control-group">
            <div className="control-group-title">Quick Processing Options</div>

            <Toggle
              label="Voice Isolation"
              checked={quickOptions.voiceIsolation}
              disabled={isProcessing}
              tooltip="Prioritizes human vocal frequencies (85 Hz – 8 kHz) over stationary room noise."
              onChange={(val) => setQuickOptions((prev) => ({ ...prev, voiceIsolation: val }))}
            />

            <Toggle
              label="De-Reverb"
              checked={quickOptions.deReverb}
              disabled={isProcessing}
              tooltip="Reduces room echo and early reflections in untreated recording spaces."
              onChange={(val) => setQuickOptions((prev) => ({ ...prev, deReverb: val }))}
            />

            <Toggle
              label="Wind Removal"
              checked={quickOptions.windRemoval}
              disabled={isProcessing}
              tooltip="Applies steep high-pass attenuation to curb low-frequency microphone wind rumble."
              onChange={(val) => setQuickOptions((prev) => ({ ...prev, windRemoval: val }))}
            />
          </div>

          <ExportControls
            mediaKind={mediaKind}
            selectedFormat={outputFormat}
            onSelectFormat={setOutputFormat}
            disabled={isProcessing}
          />

          <div className="control-group" style={{ gap: '8px' }}>
            {isProcessing && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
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

            {status === 'completed' && processingResult?.notice && (
              <div
                className="alert-banner alert-info"
                style={{ marginTop: 0, fontSize: '0.76rem' }}
              >
                <Info size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{processingResult.notice}</span>
              </div>
            )}

            <Button
              variant="primary"
              size="lg"
              fullWidth
              disabled={isProcessing}
              onClick={handleStartProcessing}
            >
              <Sliders size={15} />
              {isProcessing
                ? 'Simulating Demo...'
                : status === 'completed'
                  ? 'Re-run Demo Processing'
                  : 'Start Processing'}
            </Button>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <Button
                variant="secondary"
                size="md"
                disabled={!metadata.playable || Boolean(playback.playbackError)}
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
              disabled={status !== 'completed'}
              onClick={handleDownloadClick}
              title={
                status === 'completed'
                  ? 'Requires a connected backend DSP engine to export cleaned media'
                  : 'Run Start Processing first'
              }
            >
              <Download size={14} />
              Download Clean File (Backend Required)
            </Button>

            {downloadNotice && (
              <div
                className="alert-banner alert-warning"
                style={{ marginTop: 0, fontSize: '0.75rem' }}
              >
                {downloadNotice}
              </div>
            )}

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
