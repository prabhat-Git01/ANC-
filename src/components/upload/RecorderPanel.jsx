import { useEffect, useRef, useState } from 'react';
import { Circle, Loader2, Mic, Square, Video, X } from 'lucide-react';
import { Button } from '../common/Button';
import { useRecorder } from '../../hooks/useRecorder';

function formatClock(seconds) {
  const total = Math.floor(seconds || 0);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const METER_SEGMENTS = 24;

function LevelMeter({ level }) {
  const lit = Math.round(level * METER_SEGMENTS);
  return (
    <div className="recorder-meter" aria-hidden="true">
      {Array.from({ length: METER_SEGMENTS }, (_, i) => (
        <span
          key={i}
          className={`recorder-meter-seg ${i < lit ? 'is-lit' : ''} ${
            i >= METER_SEGMENTS - 3 ? 'is-hot' : i >= METER_SEGMENTS - 7 ? 'is-warm' : ''
          }`}
        />
      ))}
    </div>
  );
}

export function RecorderPanel({ onComplete, onClose }) {
  const [kind, setKind] = useState('audio');
  const videoRef = useRef(null);
  const { status, error, stream, elapsed, level, limitSeconds, start, stop, cancel } = useRecorder({
    kind,
    onComplete,
  });

  const isRecording = status === 'recording';
  const isBusy = isRecording || status === 'finalizing';

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = kind === 'video' ? stream : null;
  }, [stream, kind]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !isBusy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isBusy, onClose]);

  return (
    <div className="recorder-panel" role="region" aria-label="Live recording">
      <div className="recorder-header">
        <h2 className="upload-heading" style={{ margin: 0 }}>
          New recording
        </h2>
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          onClick={onClose}
          disabled={isBusy}
          aria-label="Close recorder"
          title="Close recorder"
        >
          <X size={16} />
        </Button>
      </div>

      <div className="ab-switch recorder-kind" role="group" aria-label="Recording type">
        <button
          type="button"
          className={`ab-btn ${kind === 'audio' ? 'is-active' : ''}`}
          aria-pressed={kind === 'audio'}
          disabled={isBusy}
          onClick={() => setKind('audio')}
        >
          <Mic size={13} /> Audio
        </button>
        <button
          type="button"
          className={`ab-btn ${kind === 'video' ? 'is-active' : ''}`}
          aria-pressed={kind === 'video'}
          disabled={isBusy}
          onClick={() => setKind('video')}
        >
          <Video size={13} /> Video
        </button>
      </div>

      <div className={`recorder-stage ${kind === 'video' ? 'is-video' : ''}`}>
        {kind === 'video' && (
          <video ref={videoRef} className="recorder-video" autoPlay muted playsInline />
        )}

        {status === 'requesting' && (
          <p className="recorder-stage-note">
            Waiting for {kind === 'video' ? 'camera and microphone' : 'microphone'} access…
          </p>
        )}

        {status === 'error' && <p className="recorder-stage-note is-error">{error}</p>}

        {kind === 'audio' && (status === 'ready' || isBusy) && (
          <div className="recorder-clock mono" aria-live="off">
            {formatClock(elapsed)}
          </div>
        )}

        {isRecording && (
          <span className="recorder-live mono">
            <span className="recorder-live-dot" /> REC {kind === 'video' && formatClock(elapsed)}
          </span>
        )}
      </div>

      {status !== 'error' && <LevelMeter level={level} />}

      <div className="recorder-actions">
        {!isBusy && (
          <Button
            variant="primary"
            size="lg"
            onClick={start}
            disabled={status !== 'ready'}
            className="recorder-start"
          >
            <Circle size={13} fill="currentColor" />
            Start recording
          </Button>
        )}

        {isRecording && (
          <>
            <Button variant="primary" size="lg" onClick={stop}>
              <Square size={13} fill="currentColor" />
              Stop &amp; open in studio
            </Button>
            <Button variant="ghost" size="lg" onClick={cancel}>
              Discard
            </Button>
          </>
        )}

        {status === 'finalizing' && (
          <Button variant="secondary" size="lg" disabled>
            <Loader2 size={14} className="spin" />
            Preparing recording…
          </Button>
        )}
      </div>

      <p className="recorder-hint">
        The browser&apos;s own noise suppression is switched off so the studio gets the raw sound.
        {kind === 'audio'
          ? ` Saved as WAV${limitSeconds ? `, up to ${Math.floor(limitSeconds / 60)} minutes` : ''}.`
          : ' Saved as MP4 (WebM in browsers that cannot record MP4), up to about 12 minutes.'}
      </p>
    </div>
  );
}
