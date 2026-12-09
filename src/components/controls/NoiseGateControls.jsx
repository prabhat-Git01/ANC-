import { Slider } from '../common/Slider';

export function NoiseGateControls({ settings, onChange, disabled = false }) {
  const updateField = (field, value) => {
    onChange({ ...settings, [field]: value });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <Slider
        label="Gate Threshold"
        value={settings.thresholdDb}
        min={-80}
        max={0}
        step={1}
        unit=" dB"
        disabled={disabled}
        tooltip="Signal level below which the gate attenuates background noise between phrases."
        onChange={(val) => updateField('thresholdDb', val)}
      />

      <Slider
        label="Attack Time"
        value={settings.attackMs}
        min={1}
        max={100}
        step={1}
        unit=" ms"
        disabled={disabled}
        tooltip="How quickly the gate opens once audio rises above the threshold."
        onChange={(val) => updateField('attackMs', val)}
      />

      <Slider
        label="Release Time"
        value={settings.releaseMs}
        min={20}
        max={1000}
        step={10}
        unit=" ms"
        disabled={disabled}
        tooltip="How gradually the gate closes after speech drops below the threshold."
        onChange={(val) => updateField('releaseMs', val)}
      />
    </div>
  );
}
