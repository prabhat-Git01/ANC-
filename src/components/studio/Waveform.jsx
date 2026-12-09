import { useEffect, useRef } from 'react';
import WaveSurfer from 'wavesurfer.js';

export function Waveform({
  title,
  variant = 'original',
  peaks,
  duration,
  currentTime,
  isActiveTrack = false,
  isPlaying = false,
  metaText,
  badgeText,
  emptyMessage,
  onSeek,
}) {
  const containerRef = useRef(null);
  const wsRef = useRef(null);
  const onSeekRef = useRef(onSeek);
  onSeekRef.current = onSeek;

  const isOriginal = variant === 'original';
  const baseColor = isOriginal ? '#DC4C3E' : '#0F9D8F';
  const mutedBaseColor = isOriginal ? 'rgba(220, 76, 62, 0.42)' : 'rgba(15, 157, 143, 0.42)';

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !Array.isArray(peaks) || peaks.length === 0) {
      return undefined;
    }

    const effectiveDuration = duration && duration > 0 ? duration : 1;
    let ws;

    try {
      ws = WaveSurfer.create({
        container,
        backend: 'WebAudio',
        peaks: [peaks],
        duration: effectiveDuration,
        height: 70,
        waveColor: mutedBaseColor,
        progressColor: baseColor,
        cursorColor: isActiveTrack ? '#E1E2ED' : 'transparent',
        cursorWidth: 1.5,
        barWidth: 2,
        barGap: 2,
        barRadius: 1,
        normalize: true,
        interact: true,
        fillParent: true,
      });

      ws.on('interaction', (newTime) => {
        if (typeof onSeekRef.current === 'function' && Number.isFinite(newTime)) {
          onSeekRef.current(newTime);
        }
      });

      wsRef.current = ws;
    } catch {
      wsRef.current = null;
    }

    return () => {
      wsRef.current = null;
      if (ws) {
        try {
          ws.destroy();
        } catch {
          // Ignore teardown errors when switching files rapidly
        }
      }
    };
  }, [peaks, duration, baseColor, mutedBaseColor, isActiveTrack]);

  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || !duration || duration <= 0) return;

    try {
      const clamped = Math.max(0, Math.min(currentTime, duration));
      ws.setTime(clamped);
    } catch {
      // Ignore if WaveSurfer is not yet ready
    }
  }, [currentTime, duration]);

  const cardClass = [
    'waveform-card',
    isPlaying && isActiveTrack ? (isOriginal ? 'is-playing-original' : 'is-playing-enhanced') : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={cardClass}>
      <div className="waveform-header">
        <div className="waveform-title-group">
          <span
            className="waveform-swatch"
            style={{ backgroundColor: baseColor }}
            aria-hidden="true"
          />
          <span className="waveform-label">{title}</span>
          {badgeText && (
            <span
              className="mono"
              style={{
                fontSize: '0.66rem',
                padding: '1px 6px',
                borderRadius: '3px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-secondary)',
              }}
            >
              {badgeText}
            </span>
          )}
        </div>

        {metaText && <span className="waveform-meta">{metaText}</span>}
      </div>

      {Array.isArray(peaks) && peaks.length > 0 ? (
        <div
          ref={containerRef}
          className="waveform-canvas-wrap"
          aria-label={`${title} waveform visualization`}
        />
      ) : (
        <div className="waveform-empty-state">{emptyMessage}</div>
      )}
    </div>
  );
}
