import { Slider } from '../common/Slider';

export function AiNoiseControls({ settings, onChange, disabled = false }) {
  const updateField = (field, value) => {
    onChange({ ...settings, [field]: value });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <Slider
        label="Max Noise Reduction"
        value={settings.attenuationLimitDb}
        min={6}
        max={100}
        unit=" dB"
        disabled={disabled}
        formatValue={(val) => (val >= 100 ? 'Full' : `${val} dB`)}
        tooltip="Caps how far noise is pushed down. Full removes all detected noise; 12-24 dB leaves a little natural room tone so the result sounds less processed."
        onChange={(val) => updateField('attenuationLimitDb', val)}
      />
    </div>
  );
}
