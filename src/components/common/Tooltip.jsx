import { useId, useState } from 'react';
import { HelpCircle } from 'lucide-react';

export function Tooltip({ text, label = 'More info' }) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();

  return (
    <span
      className="tooltip-wrap"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        className="tooltip-trigger"
        aria-label={label}
        aria-describedby={open ? tooltipId : undefined}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
      >
        <HelpCircle size={13} />
      </button>
      {open && (
        <span id={tooltipId} role="tooltip" className="tooltip-bubble">
          {text}
        </span>
      )}
    </span>
  );
}
