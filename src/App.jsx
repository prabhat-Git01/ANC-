import { useEffect, useRef, useState } from 'react';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { AuthNoticeModal } from './components/layout/AuthNoticeModal';
import { UploadZone } from './components/upload/UploadZone';
import { ProcessingStudio } from './components/studio/ProcessingStudio';
import { useMediaUpload } from './hooks/useMediaUpload';
import { useMediaMetadata } from './hooks/useMediaMetadata';
import { ACCEPT_ATTRIBUTE } from './utils/fileValidation';

export default function App() {
  const [theme, setTheme] = useState('dark');
  const [authModalMode, setAuthModalMode] = useState(null);
  const replaceInputRef = useRef(null);

  const {
    file,
    objectUrl,
    mediaKind,
    extension,
    warning,
    error,
    isLoadingSample,
    selectFile,
    removeMedia,
    loadSample,
    clearError,
  } = useMediaUpload();

  const metadata = useMediaMetadata(file, objectUrl, mediaKind);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleTriggerReplace = () => {
    if (replaceInputRef.current) {
      replaceInputRef.current.value = '';
      replaceInputRef.current.click();
    }
  };

  return (
    <div className="app-shell" id="top">
      <Navbar
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenAuthNotice={(mode) => setAuthModalMode(mode)}
      />

      <main className="app-main">
        <section className="hero-section">
          <h1 className="hero-title">Studio-Quality Audio &amp; Video in One Click</h1>
          <p className="hero-subtitle">
            Clean up background noise from your recordings. Get clearer speech and better audio
            without complicated editing.
          </p>
        </section>

        <input
          ref={replaceInputRef}
          type="file"
          accept={ACCEPT_ATTRIBUTE}
          className="sr-only"
          aria-label="Replace current audio or video file"
          onChange={(e) => {
            const nextFile = e.target.files && e.target.files[0];
            if (nextFile) selectFile(nextFile);
          }}
        />

        <UploadZone
          compact={Boolean(file)}
          onSelectFile={selectFile}
          onSelectSample={loadSample}
          isLoadingSample={isLoadingSample}
          error={error}
          warning={warning}
          onClearError={clearError}
        />

        {file && (
          <ProcessingStudio
            file={file}
            objectUrl={objectUrl}
            mediaKind={mediaKind}
            extension={extension}
            metadata={metadata}
            onReplaceFile={handleTriggerReplace}
            onRemoveFile={removeMedia}
          />
        )}

        <section className="info-sections" aria-label="Studio reference documentation">
          <article id="features" className="info-panel">
            <div className="info-panel-header">
              <h2 className="info-panel-title">Studio Capabilities</h2>
              <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                AUDIO + VIDEO WORKFLOWS
              </span>
            </div>
            <div className="info-grid-3">
              <div className="info-item">
                <h3 className="info-item-title">Browser-Native Inspection</h3>
                <p className="info-item-desc">
                  Reads actual file duration, video resolution, sample rate, channel count, and PCM
                  peaks via the Web Audio API without uploading media to external servers.
                </p>
              </div>
              <div className="info-item">
                <h3 className="info-item-title">Dual Processing Methods</h3>
                <p className="info-item-desc">
                  Switch between Adaptive Noise Reduction (suppression, preservation, smoothing) and
                  Noise Gate (dB threshold, attack, release) with dedicated parameter controls.
                </p>
              </div>
              <div className="info-item">
                <h3 className="info-item-title">Synchronized A/B Workspace</h3>
                <p className="info-item-desc">
                  Compare Original and Demo Enhanced waveforms on a unified timeline with instant
                  scrubbing and synchronized video preview framing.
                </p>
              </div>
            </div>
          </article>

          <article id="how-it-works" className="info-panel">
            <div className="info-panel-header">
              <h2 className="info-panel-title">How It Works</h2>
              <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                3-STAGE PIPELINE
              </span>
            </div>
            <div className="info-grid-3">
              <div className="info-item">
                <h3 className="info-item-title">1. Load &amp; Validate</h3>
                <p className="info-item-desc">
                  Drop or browse MP3, WAV, M4A, AAC, OGG, MP4, MOV, WEBM, or MKV files up to 250 MB.
                </p>
              </div>
              <div className="info-item">
                <h3 className="info-item-title">2. Configure Suppression</h3>
                <p className="info-item-desc">
                  Choose Adaptive Noise Reduction or Noise Gate, adjust sliders, toggle Voice
                  Isolation / De-Reverb / Wind Removal, and pick an output container.
                </p>
              </div>
              <div className="info-item">
                <h3 className="info-item-title">3. Preview &amp; Export Config</h3>
                <p className="info-item-desc">
                  Run the demo processing adapter to preview simulated attenuation envelopes or
                  export the structured JSON job configuration for a backend DSP pipeline.
                </p>
              </div>
            </div>
          </article>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: '16px',
            }}
          >
            <article id="pricing" className="info-panel">
              <div className="info-panel-header">
                <h2 className="info-panel-title">Workspace Mode</h2>
              </div>
              <p
                style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '8px' }}
              >
                SoundClear is currently running in <strong>Frontend Demo Mode</strong>. Local
                waveform inspection, media playback, and UI controls are free to test in your
                browser with no account required.
              </p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Server-side denoising and transcoded media downloads depend on connecting a backend
                DSP worker.
              </p>
            </article>

            <article id="docs" className="info-panel">
              <div className="info-panel-header">
                <h2 className="info-panel-title">Browser Format &amp; Codec Notes</h2>
              </div>
              <p
                style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '8px' }}
              >
                WAV, MP3, OGG, MP4 (H.264/AAC), and WEBM decode natively in most modern browsers.
                Containers such as MKV or specialized MOV codecs may show limited browser preview
                and require server-side FFmpeg decoding for full waveform extraction.
              </p>
            </article>
          </div>

          <article id="api" className="info-panel">
            <div className="info-panel-header">
              <h2 className="info-panel-title">Backend Adapter Payload Contract</h2>
              <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                src/services/processingService.js
              </span>
            </div>
            <pre className="code-block">
              {`{
  "engineMode": "demo-frontend-adapter",
  "input": { "filename": "interview.mp4", "sizeBytes": 18432000, "mediaKind": "video" },
  "processing": {
    "method": "adaptive",
    "parameters": { "suppressionIntensity": 68, "voicePreservation": 78, "spectralSmoothing": 45 },
    "enhancements": { "voiceIsolation": true, "deReverb": false, "windRemoval": false }
  },
  "output": { "format": "mp4" }
}`}
            </pre>
          </article>
        </section>
      </main>

      <Footer />

      <AuthNoticeModal mode={authModalMode} onClose={() => setAuthModalMode(null)} />
    </div>
  );
}
