import { useEffect } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { Button } from '../common/Button';

export function AuthNoticeModal({ mode, onClose }) {
  useEffect(() => {
    if (!mode) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mode, onClose]);

  if (!mode) return null;

  const isSignup = mode === 'signup';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldAlert size={18} color="#2563EB" />
            <h2 id="auth-modal-title" style={{ fontSize: '1.05rem' }}>
              {isSignup ? 'Sign Up Free — UI Entry Point' : 'Login — UI Entry Point'}
            </h2>
          </div>
          <Button variant="ghost" size="sm" iconOnly onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </Button>
        </div>

        <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
          This SoundClear workspace is running as a <strong>frontend-only build</strong>. No
          authentication backend or user database is connected.
        </p>

        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
          You can upload local audio or video files, inspect browser-decoded waveforms, and test the
          studio controls immediately without creating an account.
        </p>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="primary" size="sm" onClick={onClose}>
            Continue to Studio
          </Button>
        </div>
      </div>
    </div>
  );
}
