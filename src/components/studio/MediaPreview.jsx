import { NoiseModeSelector } from '../controls/NoiseModeSelector';
import { Waveform } from './Waveform';
import { AudioPlayer } from './AudioPlayer';
import { VideoPlayer } from './VideoPlayer';
import { formatDuration } from '../../utils/formatDuration';

export function MediaPreview({
  mediaKind,
  objectUrl,
  metadata,
  playback,
  mode,
  onModeChange,
  isProcessing,
  activeVersion,
  onChangeVersion,
  enhancedPeaks,
  processingStatus,
}) {
  const {
    mediaRef,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    playbackError,
    bindMediaEvents,
    togglePlay,
    seekTo,
    skipBy,
    setVolume,
    toggleMute,
  } = playback;

  const effectivePlayable = metadata.playable && !playbackError;
  const originalMetaText = metadata.audioStats
    ? `${(metadata.audioStats.sampleRate / 1000).toFixed(1)} kHz · ${metadata.audioStats.channels} ch · Peak ${metadata.audioStats.peakDbfs}`
    : metadata.isAnalyzing
      ? 'Analyzing audio buffer...'
      : 'PCM stats unavailable';

  const enhancedAvailable = processingStatus === 'completed';
  const enhancedMetaText = enhancedAvailable
    ? 'Simulated profile preview · Original source audio remains unmodified'
    : 'Awaiting processing';

  const enhancedEmptyMessage =
    processingStatus === 'processing'
      ? 'Generating demo preview waveform...'
      : metadata.peaks
        ? 'Configure noise controls on the right and click Start Processing to generate a demo preview.'
        : 'Enhanced waveform preview requires decodable audio peaks or a connected backend engine.';

  return (
    <div className="studio-workspace">
      <div className="workspace-toolbar">
        <NoiseModeSelector mode={mode} onChange={onModeChange} disabled={isProcessing} />

        <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
          {formatDuration(currentTime, true)} / {formatDuration(duration, true)}
        </span>
      </div>

      {mediaKind === 'video' ? (
        <VideoPlayer
          mediaRef={mediaRef}
          objectUrl={objectUrl}
          bindMediaEvents={bindMediaEvents}
          isPlaying={isPlaying}
          duration={duration}
          videoWidth={metadata.videoWidth}
          videoHeight={metadata.videoHeight}
          playable={effectivePlayable}
          activeVersion={activeVersion}
          onTogglePlay={togglePlay}
        />
      ) : (
        <audio ref={mediaRef} src={objectUrl} preload="metadata" {...bindMediaEvents()} />
      )}

      {(metadata.metadataError || playbackError) && (
        <div className="alert-banner alert-warning" style={{ marginTop: 0 }} role="status">
          {playbackError || metadata.metadataError}
        </div>
      )}

      <Waveform
        title="ORIGINAL AUDIO"
        variant="original"
        peaks={metadata.peaks}
        duration={duration}
        currentTime={currentTime}
        isActiveTrack={activeVersion === 'original'}
        isPlaying={isPlaying}
        metaText={originalMetaText}
        badgeText={metadata.waveformDecoded ? 'DECODED PCM' : null}
        emptyMessage={
          metadata.isAnalyzing
            ? 'Decoding audio waveform...'
            : metadata.waveformMessage || 'Waveform unavailable for this media file.'
        }
        onSeek={seekTo}
      />

      <Waveform
        title="ENHANCED AUDIO"
        variant="enhanced"
        peaks={enhancedPeaks}
        duration={duration}
        currentTime={currentTime}
        isActiveTrack={activeVersion === 'enhanced'}
        isPlaying={isPlaying}
        metaText={enhancedMetaText}
        badgeText={enhancedPeaks ? 'DEMO SIMULATION' : null}
        emptyMessage={enhancedEmptyMessage}
        onSeek={seekTo}
      />

      {activeVersion === 'enhanced' && enhancedAvailable && (
        <div className="alert-banner alert-info" style={{ marginTop: 0 }} role="status">
          <span>
            <strong>Demo A/B Notice:</strong> Browser playback uses the original media stream
            because real-time noise cancellation requires a backend DSP engine. The teal waveform
            above illustrates the simulated attenuation envelope.
          </span>
        </div>
      )}

      <AudioPlayer
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        isMuted={isMuted}
        playable={effectivePlayable}
        activeVersion={activeVersion}
        enhancedAvailable={enhancedAvailable}
        onTogglePlay={togglePlay}
        onSeek={seekTo}
        onSkipBy={skipBy}
        onChangeVolume={setVolume}
        onToggleMute={toggleMute}
        onChangeVersion={onChangeVersion}
      />
    </div>
  );
}
