import { useId } from 'react';
import { Tooltip } from './Tooltip';

export function Toggle({ label, checked, onChange, tooltip, disabled = false }) {
  const toggleId = useId();

  return (
    <div className="toggle-row">
      <label htmlFor={toggleId} className="toggle-label-wrap">
        <span>{label}</span>
        {tooltip && <Tooltip text={tooltip} label={`${label} info`} />}
      </label>
      <button
        id={toggleId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        className={`toggle-btn ${checked ? 'is-checked' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="toggle-thumb" />
      </button>
    </div>
  );
}
