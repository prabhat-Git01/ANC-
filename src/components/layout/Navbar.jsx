import { useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { Button } from '../common/Button';

const NAV_LINKS = [
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#pricing', label: 'Pricing' },
  { href: '#api', label: 'API' },
  { href: '#docs', label: 'Docs' },
];

export function Navbar({ theme, onToggleTheme, onOpenAuthNotice }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <a href="#top" className="navbar-brand" aria-label="SoundClear Home">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="5" fill="#1D1F2A" stroke="#2E3240" />
            <rect x="6" y="12" width="3" height="8" rx="1" fill="#2563EB" />
            <rect x="11" y="7" width="3" height="18" rx="1" fill="#0F9D8F" />
            <rect x="16" y="10" width="3" height="12" rx="1" fill="#E1E2ED" />
            <rect x="21" y="6" width="3" height="20" rx="1" fill="#2563EB" />
          </svg>
          <span>SoundClear</span>
          <span className="navbar-brand-tag">STUDIO</span>
        </a>

        <nav className="navbar-links" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => (
            <a key={item.href} href={item.href} className="navbar-link">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="navbar-actions">
          <Button
            variant="secondary"
            size="sm"
            iconOnly
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </Button>

          <div className="navbar-desktop-auth">
            <Button variant="ghost" size="sm" onClick={() => onOpenAuthNotice('login')}>
              Login
            </Button>
            <Button variant="primary" size="sm" onClick={() => onOpenAuthNotice('signup')}>
              Sign Up Free
            </Button>
          </div>

          <button
            type="button"
            className="navbar-mobile-toggle"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={17} /> : <Menu size={17} />}
          </button>
        </div>
      </div>

      <div className={`navbar-mobile-drawer ${mobileOpen ? 'is-open' : ''}`}>
        {NAV_LINKS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="navbar-link"
            onClick={() => setMobileOpen(false)}
          >
            {item.label}
          </a>
        ))}
        <div style={{ display: 'flex', gap: '8px', paddingTop: '8px' }}>
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            onClick={() => {
              setMobileOpen(false);
              onOpenAuthNotice('login');
            }}
          >
            Login
          </Button>
          <Button
            variant="primary"
            size="sm"
            fullWidth
            onClick={() => {
              setMobileOpen(false);
              onOpenAuthNotice('signup');
            }}
          >
            Sign Up Free
          </Button>
        </div>
      </div>
    </header>
  );
}
