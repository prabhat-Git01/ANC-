export function BeforeAfterToggle({ activeVersion, enhancedAvailable, onChange }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
      <div className="ab-switch" role="group" aria-label="Before and after audio comparison">
        <button
          type="button"
          className={`ab-btn ${activeVersion === 'original' ? 'is-original' : ''}`}
          aria-pressed={activeVersion === 'original'}
          onClick={() => onChange('original')}
        >
          Original Audio
        </button>

        <button
          type="button"
          className={`ab-btn ${activeVersion === 'enhanced' ? 'is-enhanced' : ''}`}
          aria-pressed={activeVersion === 'enhanced'}
          disabled={!enhancedAvailable}
          title={
            enhancedAvailable
              ? 'Preview simulated enhanced state'
              : 'Run Start Processing first to unlock comparison'
          }
          onClick={() => onChange('enhanced')}
        >
          Enhanced (Demo)
        </button>
      </div>

      <span
        className={`active-track-pill ${activeVersion === 'enhanced' ? 'enhanced' : 'original'}`}
      >
        {activeVersion === 'enhanced' ? 'ACTIVE: ENHANCED DEMO' : 'ACTIVE: ORIGINAL'}
      </span>
    </div>
  );
}
