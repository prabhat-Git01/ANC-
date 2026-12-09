import { Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../common/Button';
import { BeforeAfterToggle } from './BeforeAfterToggle';
import { formatDuration } from '../../utils/formatDuration';

export function AudioPlayer({
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  playable,
  activeVersion,
  enhancedAvailable,
  onTogglePlay,
  onSeek,
  onSkipBy,
  onChangeVolume,
  onToggleMute,
  onChangeVersion,
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div className="transport-bar">
        <div className="transport-left">
          <Button
            variant="primary"
            size="sm"
            disabled={!playable}
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause playback' : 'Play media'}
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            {isPlaying ? 'Pause' : 'Play'}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            iconOnly
            disabled={!playable}
            onClick={() => onSkipBy(-5)}
            aria-label="Skip backward 5 seconds"
            title="Skip -5s"
          >
            <RotateCcw size={14} />
          </Button>

          <Button
            variant="secondary"
            size="sm"
            iconOnly
            disabled={!playable}
            onClick={() => onSkipBy(5)}
            aria-label="Skip forward 5 seconds"
            title="Skip +5s"
          >
            <RotateCw size={14} />
          </Button>

          <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--text-main)' }}>
            {formatDuration(currentTime, true)} / {formatDuration(duration, true)}
          </span>
        </div>

        <div className="transport-right">
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </Button>
          <input
            type="range"
            className="range-input"
            style={{ width: '84px' }}
            min={0}
            max={1}
            step={0.02}
            value={isMuted ? 0 : volume}
            aria-label="Playback volume"
            onChange={(e) => onChangeVolume(Number(e.target.value))}
          />
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
        }}
      >
        <BeforeAfterToggle
          activeVersion={activeVersion}
          enhancedAvailable={enhancedAvailable}
          onChange={onChangeVersion}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 200px' }}>
          <input
            type="range"
            className="range-input"
            min={0}
            max={duration > 0 ? duration : 1}
            step={0.05}
            value={Math.min(currentTime, duration || 1)}
            disabled={!playable || !duration}
            aria-label="Seek timeline"
            onChange={(e) => onSeek(Number(e.target.value))}
          />
        </div>
      </div>
    </div>
  );
}
