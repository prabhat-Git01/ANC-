import { Check } from 'lucide-react';

const INCLUDED = [
  'Automatic AI noise removal, no settings to tweak',
  'Audio and video export: WAV, MP3, AAC, MP4 and MOV',
  'Unlimited jobs: the only cap is 250 MB per file',
  'Full local REST API, no API key',
  'No account, no login, no credit card',
];

export function PricingSection() {
  return (
    <article id="pricing" className="info-panel pricing-panel">
      <div className="info-panel-header">
        <h2 className="info-panel-title">Pricing</h2>
        <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          ONE PLAN · EVERYTHING INCLUDED
        </span>
      </div>

      <div className="pricing-card">
        <div className="pricing-plan">
          <span className="pricing-plan-name">Free Forever</span>
          <div className="pricing-amount">
            <span className="pricing-price">$0</span>
            <span className="pricing-period">forever</span>
          </div>
          <p className="pricing-note">
            SoundClear runs entirely on your own machine, so there is nothing to bill for. No
            trials, no tiers and no paid upgrades.
          </p>
          <a href="#top" className="btn btn-primary btn-sm pricing-cta">
            Start cleaning audio
          </a>
        </div>

        <ul className="pricing-features">
          {INCLUDED.map((item) => (
            <li key={item}>
              <Check size={15} className="pricing-check" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
