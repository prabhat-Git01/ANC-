import { RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '../common/Button';
import { StatusBadge } from '../common/StatusBadge';
import { FileInfo } from '../upload/FileInfo';

export function StudioHeader({
  file,
  mediaKind,
  extension,
  duration,
  videoWidth,
  videoHeight,
  audioStats,
  status,
  onReplaceFile,
  onRemoveFile,
}) {
  return (
    <div className="studio-header">
      <FileInfo
        file={file}
        mediaKind={mediaKind}
        extension={extension}
        duration={duration}
        videoWidth={videoWidth}
        videoHeight={videoHeight}
        audioStats={audioStats}
      />

      <div className="studio-header-actions">
        <StatusBadge status={status} />

        <Button variant="secondary" size="sm" onClick={onReplaceFile}>
          <RefreshCw size={13} />
          Replace File
        </Button>

        <Button variant="danger-ghost" size="sm" onClick={onRemoveFile}>
          <Trash2 size={13} />
          Remove
        </Button>
      </div>
    </div>
  );
}
