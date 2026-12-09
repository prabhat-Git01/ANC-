import { Slider } from '../common/Slider';

export function NoiseReductionControls({ settings, onChange, disabled = false }) {
  const updateField = (field, value) => {
    onChange({ ...settings, [field]: value });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <Slider
        label="Noise Suppression Intensity"
        value={settings.suppressionIntensity}
        min={0}
        max={100}
        unit="%"
        disabled={disabled}
        tooltip="Target attenuation strength for broadband room noise, fans, and hum. Configures the processing payload."
        onChange={(val) => updateField('suppressionIntensity', val)}
      />

      <Slider
        label="Voice Preservation"
        value={settings.voicePreservation}
        min={0}
        max={100}
        unit="%"
        disabled={disabled}
        tooltip="Balances aggressiveness against natural vocal harmonics and consonant clarity."
        onChange={(val) => updateField('voicePreservation', val)}
      />

      <Slider
        label="Spectral Smoothing"
        value={settings.spectralSmoothing}
        min={0}
        max={100}
        unit="%"
        disabled={disabled}
        tooltip="Reduces metallic artifacts between speech syllables during heavy noise reduction."
        onChange={(val) => updateField('spectralSmoothing', val)}
      />
    </div>
  );
}
