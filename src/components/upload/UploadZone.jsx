import { useRef, useState } from 'react';
import { FolderOpen, Mic, Upload, Volume2 } from 'lucide-react';
import { Button } from '../common/Button';
import { FileValidation } from './FileValidation';
import { RecorderPanel } from './RecorderPanel';
import {
  ACCEPT_ATTRIBUTE,
  SUPPORTED_AUDIO_EXTENSIONS,
  SUPPORTED_VIDEO_EXTENSIONS,
} from '../../utils/fileValidation';
import { SAMPLE_RECORDINGS } from '../../services/mediaService';

export function UploadZone({
  onSelectFile,
  onSelectSample,
  isLoadingSample,
  error,
  warning,
  onClearError,
  compact = false,
}) {
  const inputRef = useRef(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isRecorderOpen, setIsRecorderOpen] = useState(false);

  const handleFiles = (fileList) => {
    const picked = fileList && fileList.length > 0 ? fileList[0] : null;
    onSelectFile(picked);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    handleFiles(e.dataTransfer?.files);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const openFilePicker = () => {
    if (inputRef.current) {
      inputRef.current.value = '';
      inputRef.current.click();
    }
  };

  const hasAlerts = Boolean(error || warning);

  if (compact && !hasAlerts) {
    return (
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="sr-only"
        aria-label="Choose audio or video file"
        onChange={(e) => handleFiles(e.target.files)}
      />
    );
  }

  return (
    <section className="upload-section" aria-label="Media upload">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="sr-only"
        aria-label="Choose audio or video file"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {!compact && isRecorderOpen && (
        <RecorderPanel
          onComplete={(recordedFile) => {
            if (onSelectFile(recordedFile) !== false) setIsRecorderOpen(false);
          }}
          onClose={() => setIsRecorderOpen(false)}
        />
      )}

      {!compact && !isRecorderOpen && (
        <div
          className={`upload-dropzone ${isDragOver ? 'is-dragover' : ''}`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={(e) => {
            if (e.target.closest('button')) return;
            openFilePicker();
          }}
        >
          <div className="upload-icon-box" aria-hidden="true">
            <Upload size={20} />
          </div>

          <h2 className="upload-heading">Drag &amp; drop, browse, or record audio or video</h2>
          <p className="upload-meta">
            Inspect waveforms, preview original media, and configure noise-reduction presets
            locally.
          </p>

          <div className="upload-actions">
            <Button variant="primary" size="lg" onClick={openFilePicker}>
              <FolderOpen size={16} />
              Browse Files
            </Button>
            <Button variant="secondary" size="lg" onClick={() => setIsRecorderOpen(true)}>
              <Mic size={16} />
              Record
            </Button>
          </div>

          <div className="upload-formats-row mono">
            <span>Audio: {SUPPORTED_AUDIO_EXTENSIONS.map((e) => e.toUpperCase()).join(', ')}</span>
            <span>Video: {SUPPORTED_VIDEO_EXTENSIONS.map((e) => e.toUpperCase()).join(', ')}</span>
            <span>Max size: 250 MB</span>
          </div>

          <div className="upload-samples">
            <span className="upload-samples-label">Try synthesized test WAV:</span>
            {SAMPLE_RECORDINGS.map((sample) => (
              <Button
                key={sample.id}
                variant="secondary"
                size="sm"
                disabled={isLoadingSample}
                title={sample.description}
                onClick={() => onSelectSample(sample)}
              >
                <Volume2 size={13} />
                {sample.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      <FileValidation error={error} warning={warning} onDismissError={onClearError} />
    </section>
  );
}
