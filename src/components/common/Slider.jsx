import { useId } from 'react';
import { Tooltip } from './Tooltip';

export function Slider({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  unit = '',
  tooltip,
  disabled = false,
  formatValue,
  onChange,
}) {
  const inputId = useId();

  return (
    <div className="slider-row">
      <div className="slider-header">
        <label htmlFor={inputId} className="slider-label-wrap">
          <span>{label}</span>
          {tooltip && <Tooltip text={tooltip} label={`${label} info`} />}
        </label>
        <span className="slider-value">{formatValue ? formatValue(value) : `${value}${unit}`}</span>
      </div>
      <input
        id={inputId}
        type="range"
        className="range-input"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
