import { EXPORT_FORMATS_BY_MEDIA } from '../../services/processingService';

export function ExportControls({ mediaKind, selectedFormat, onSelectFormat, disabled = false }) {
  const formats = EXPORT_FORMATS_BY_MEDIA[mediaKind] || EXPORT_FORMATS_BY_MEDIA.audio;

  return (
    <div className="control-group">
      <div className="control-group-title">Output Format</div>
      <div className={`format-grid ${formats.length === 2 ? 'cols-2' : ''}`}>
        {formats.map((fmt) => {
          const isSelected = selectedFormat === fmt.id;
          return (
            <button
              key={fmt.id}
              type="button"
              disabled={disabled}
              className={`format-option ${isSelected ? 'is-selected' : ''}`}
              aria-pressed={isSelected}
              title={fmt.detail}
              onClick={() => onSelectFormat(fmt.id)}
            >
              {fmt.label}
            </button>
          );
        })}
      </div>
      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
        Target container: <span className="mono">{selectedFormat.toUpperCase()}</span> (
        {formats.find((f) => f.id === selectedFormat)?.detail || 'Backend encoder required'}).
      </p>
    </div>
  );
}
