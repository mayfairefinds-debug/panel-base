/** Clip and song arrangement data model. Pure data; no audio or DOM. */

export function clipId() { return `clip-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }

export function createClip({ name, trackSnapshots, bpm = 120, duration }) {
  if (!name || typeof name !== 'string') throw new TypeError('Clip requires a name');
  if (!Array.isArray(trackSnapshots) || !trackSnapshots.length) throw new TypeError('Clip requires at least one track snapshot');
  if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('Clip duration must be positive');
  return Object.freeze({
    id: clipId(),
    name: name.slice(0, 64),
    bpm: Number(bpm),
    duration,
    trackSnapshots: Object.freeze(trackSnapshots.map(s => Object.freeze({
      name: s.name || 'Untitled',
      buffer: s.buffer,
      volume: Math.max(0, Math.min(1, Number(s.volume) || 1)),
      pan: Math.max(-1, Math.min(1, Number(s.pan) || 0)),
    }))),
    createdAt: Date.now(),
  });
}

export function formatDuration(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60), ms = Math.floor((seconds % 1) * 10);
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}.${ms}` : `${s}.${ms}s`;
}
