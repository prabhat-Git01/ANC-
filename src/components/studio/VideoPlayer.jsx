import { Pause, Play } from 'lucide-react';
import { Button } from '../common/Button';
import { formatDuration } from '../../utils/formatDuration';

export function VideoPlayer({
  mediaRef,
  objectUrl,
  bindMediaEvents,
  isPlaying,
  duration,
  videoWidth,
  videoHeight,
  playable,
  activeVersion,
  onTogglePlay,
}) {
  return (
    <div className="video-frame-card">
      <div className="video-stage">
        <video
          ref={mediaRef}
          src={objectUrl}
          className="video-element"
          playsInline
          preload="metadata"
          onClick={playable ? onTogglePlay : undefined}
          {...bindMediaEvents()}
        />
      </div>

      <div className="video-footer-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Button
            variant="secondary"
            size="sm"
            disabled={!playable}
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
          >
            {isPlaying ? <Pause size={13} /> : <Play size={13} />}
            {isPlaying ? 'Pause Video' : 'Play Video'}
          </Button>
          <span className="mono">
            {videoWidth && videoHeight ? `${videoWidth}×${videoHeight}` : 'Video Preview'}
          </span>
        </div>

        <div className="mono" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span>
            Audio Track: {activeVersion === 'enhanced' ? 'Enhanced (Demo)' : 'Original Source'}
          </span>
          <span>·</span>
          <span>{formatDuration(duration)}</span>
        </div>
      </div>
    </div>
  );
}
