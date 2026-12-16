import { Tooltip } from '../common/Tooltip';
import { PROCESSING_MODES } from '../../services/processingService';

export function NoiseModeSelector({ mode, onChange, disabled = false, unavailableModes = {} }) {
  return (
    <div className="mode-tabs" role="tablist" aria-label="Noise reduction method">
      {Object.values(PROCESSING_MODES).map((item) => {
        const isActive = mode === item.id;
        const unavailableReason = unavailableModes[item.id];
        return (
          <div key={item.id} className={`mode-tab-item ${isActive ? 'is-active' : ''}`}>
            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={disabled || Boolean(unavailableReason)}
              title={unavailableReason || undefined}
              className={`mode-tab ${isActive ? 'is-active' : ''}`}
              onClick={() => onChange(item.id)}
            >
              {item.label}
            </button>
            <Tooltip text={item.shortDesc} label={`${item.label} description`} />
          </div>
        );
      })}
    </div>
  );
}
