/**
 * Formats seconds into MM:SS or HH:MM:SS, with optional centiseconds.
 */
export function formatDuration(seconds, showCentiseconds = false) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return showCentiseconds ? '--:--.--' : '--:--';
  }

  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const cs = Math.floor((seconds % 1) * 100);

  const pad = (n) => String(n).padStart(2, '0');
  const base = hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;

  return showCentiseconds ? `${base}.${pad(cs)}` : base;
}
