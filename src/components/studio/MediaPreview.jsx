import { Waveform } from './Waveform';
import { AudioPlayer } from './AudioPlayer';
import { VideoPlayer } from './VideoPlayer';

export function MediaPreview({
  mediaKind,
  mediaSrc,
  metadata,
  originalPeaks,
  canPlay,
  playback,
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

  const effectivePlayable = canPlay;
  const originalMetaText = metadata.audioStats
    ? `${(metadata.audioStats.sampleRate / 1000).toFixed(1)} kHz · ${metadata.audioStats.channels} ch · Peak ${metadata.audioStats.peakDbfs}`
    : metadata.isAnalyzing
      ? 'Analyzing audio buffer...'
      : 'PCM stats unavailable';

  const enhancedAvailable = processingStatus === 'completed';
  const enhancedMetaText = enhancedAvailable
    ? 'Noise-reduced output · Click to seek, use Compare to A/B'
    : 'Awaiting processing';

  const enhancedEmptyMessage =
    processingStatus === 'processing'
      ? 'Removing noise...'
      : processingStatus === 'failed'
        ? 'Processing failed. See the message on the right.'
        : 'Adjust the controls on the right and click Start Processing to clean this recording.';

  return (
    <div className="studio-workspace">
      {mediaKind === 'video' ? (
        <VideoPlayer
          mediaRef={mediaRef}
          src={mediaSrc}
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
        <audio ref={mediaRef} src={mediaSrc} preload="metadata" {...bindMediaEvents()} />
      )}

      {(playbackError ||
        (metadata.metadataError && !(activeVersion === 'enhanced' && enhancedAvailable))) && (
        <div className="alert-banner alert-warning" style={{ marginTop: 0 }} role="status">
          {playbackError || metadata.metadataError}
        </div>
      )}

      <Waveform
        title="ORIGINAL AUDIO"
        variant="original"
        peaks={originalPeaks}
        duration={duration}
        currentTime={currentTime}
        isActiveTrack={activeVersion === 'original'}
        isPlaying={isPlaying}
        metaText={originalMetaText}
        badgeText={
          metadata.waveformDecoded ? 'DECODED PCM' : originalPeaks ? 'FFMPEG DECODED' : null
        }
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
        badgeText={enhancedPeaks ? 'PROCESSED' : null}
        emptyMessage={enhancedEmptyMessage}
        onSeek={seekTo}
      />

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
