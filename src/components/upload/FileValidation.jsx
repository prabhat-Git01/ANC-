import { AlertCircle, AlertTriangle, X } from 'lucide-react';
import { Button } from '../common/Button';

export function FileValidation({ error, warning, onDismissError }) {
  if (!error && !warning) return null;

  return (
    <>
      {error && (
        <div className="alert-banner alert-error" role="alert">
          <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '1px' }} />
          <div style={{ flex: 1 }}>{error}</div>
          {onDismissError && (
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              onClick={onDismissError}
              aria-label="Dismiss validation error"
            >
              <X size={14} />
            </Button>
          )}
        </div>
      )}

      {warning && (
        <div className="alert-banner alert-warning" role="status">
          <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: '1px' }} />
          <div style={{ flex: 1 }}>{warning}</div>
        </div>
      )}
    </>
  );
}
