import { useEffect, useRef, useState } from 'react';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { UploadZone } from './components/upload/UploadZone';
import { ProcessingStudio } from './components/studio/ProcessingStudio';
import { useMediaUpload } from './hooks/useMediaUpload';
import { useMediaMetadata } from './hooks/useMediaMetadata';
import { ACCEPT_ATTRIBUTE } from './utils/fileValidation';
import { ApiReference } from './components/layout/ApiReference';
import { PricingSection } from './components/layout/PricingSection';

export default function App() {
  const [theme, setTheme] = useState('dark');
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
      <Navbar theme={theme} onToggleTheme={handleToggleTheme} />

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
                <h3 className="info-item-title">Automatic AI Noise Removal</h3>
                <p className="info-item-desc">
                  A speech-trained neural network finds and removes background noise, hum, hiss and
                  wind from speech on its own, with no settings to tune.
                </p>
              </div>
              <div className="info-item">
                <h3 className="info-item-title">Synchronized A/B Workspace</h3>
                <p className="info-item-desc">
                  Compare Original and Enhanced audio on a unified timeline: switching keeps the
                  playhead, so you hear exactly what the noise reduction removed.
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
                <h3 className="info-item-title">2. Pick an Output Format</h3>
                <p className="info-item-desc">
                  Choose the output container and click Start Processing. The AI removes the noise
                  automatically; the one slider is only there if the voice sounds too dry.
                </p>
              </div>
              <div className="info-item">
                <h3 className="info-item-title">3. Clean, Compare &amp; Download</h3>
                <p className="info-item-desc">
                  The local engine removes the noise, then you A/B the result against the original
                  and download the cleaned audio or video in your chosen format.
                </p>
              </div>
            </div>
          </article>

          <PricingSection />

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: '16px',
            }}
          >
            <article id="local" className="info-panel">
              <div className="info-panel-header">
                <h2 className="info-panel-title">Local Engine</h2>
              </div>
              <p
                style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '8px' }}
              >
                SoundClear runs on a <strong>local processing engine</strong>: your files are
                uploaded only to the backend on this machine and are deleted after 2 hours.
              </p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Start the engine with <code>npm run backend</code> alongside{' '}
                <code>npm run dev</code>.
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
                Containers such as MKV or specialized MOV codecs may not preview in the browser; the
                engine decodes them with FFmpeg and the cleaned MP4 preview plays normally.
              </p>
            </article>
          </div>

          <ApiReference />
        </section>
      </main>

      <Footer />
    </div>
  );
}
