import { FileAudio, FileVideo } from 'lucide-react';
import { formatFileSize } from '../../utils/formatFileSize';
import { formatDuration } from '../../utils/formatDuration';

export function FileInfo({
  file,
  mediaKind,
  extension,
  duration,
  videoWidth,
  videoHeight,
  audioStats,
}) {
  if (!file) return null;

  const isVideo = mediaKind === 'video';

  return (
    <div className="studio-file-identity">
      <div className="studio-file-icon" aria-hidden="true">
        {isVideo ? <FileVideo size={18} /> : <FileAudio size={18} />}
      </div>
      <div style={{ minWidth: 0 }}>
        <div className="studio-file-name" title={file.name}>
          {file.name}
        </div>
        <div className="studio-file-specs mono">
          <span>{extension ? extension.toUpperCase() : mediaKind.toUpperCase()}</span>
          <span>·</span>
          <span>{formatFileSize(file.size)}</span>
          <span>·</span>
          <span>{duration != null ? formatDuration(duration) : 'Duration N/A'}</span>
          {isVideo && videoWidth && videoHeight && (
            <>
              <span>·</span>
              <span>
                {videoWidth}×{videoHeight}
              </span>
            </>
          )}
          {audioStats?.sampleRate && (
            <>
              <span>·</span>
              <span>{(audioStats.sampleRate / 1000).toFixed(1)} kHz</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
