/** Pure studio session data: tracks, pads, timing. No Web Audio or DOM. */
export const STUDIO_LIMITS = Object.freeze({
  maxTracks: 16,
  maxLoopSeconds: 300,
  minLoopSeconds: 0.1,
  maxPads: 16,
  bpmMin: 40,
  bpmMax: 300,
  barsMin: 1,
  barsMax: 64,
  maxNameLength: 64,
});

export function validateTrack(track) {
  if (!track || typeof track !== 'object') throw new TypeError('Expected a track object');
  const { id, name = '', volume = 1, pan = 0, muted = false, solo = false } = track;
  if (typeof id !== 'string' || !id) throw new TypeError('Track requires a string id');
  if (typeof name !== 'string') throw new TypeError('Track name must be a string');
  const v = Number(volume), p = Number(pan);
  if (!Number.isFinite(v) || v < 0 || v > 1) throw new RangeError('Volume must be 0–1');
  if (!Number.isFinite(p) || p < -1 || p > 1) throw new RangeError('Pan must be −1 to 1');
  return Object.freeze({ id, name: name.slice(0, STUDIO_LIMITS.maxNameLength), volume: v, pan: p, muted: Boolean(muted), solo: Boolean(solo) });
}

export function validatePadMapping(mapping) {
  if (!mapping || typeof mapping !== 'object') throw new TypeError('Expected a pad mapping');
  const { padIndex, trackId = '', action = 'toggle' } = mapping;
  if (!Number.isInteger(padIndex) || padIndex < 0 || padIndex >= STUDIO_LIMITS.maxPads) throw new RangeError('Invalid pad index');
  if (!['toggle', 'mute', 'solo', 'record'].includes(action)) throw new TypeError('Invalid pad action');
  return Object.freeze({ padIndex, trackId: String(trackId), action });
}

export function studioSession({ bpm = 120, bars = 4, tracks = [], padMappings = [] } = {}) {
  const b = Number(bpm), br = Number(bars);
  if (!Number.isFinite(b) || b < STUDIO_LIMITS.bpmMin || b > STUDIO_LIMITS.bpmMax) throw new RangeError(`BPM must be ${STUDIO_LIMITS.bpmMin}–${STUDIO_LIMITS.bpmMax}`);
  if (!Number.isInteger(br) || br < STUDIO_LIMITS.barsMin || br > STUDIO_LIMITS.barsMax) throw new RangeError(`Bars must be ${STUDIO_LIMITS.barsMin}–${STUDIO_LIMITS.barsMax}`);
  if (!Array.isArray(tracks) || tracks.length > STUDIO_LIMITS.maxTracks) throw new RangeError(`Maximum ${STUDIO_LIMITS.maxTracks} tracks`);
  if (!Array.isArray(padMappings)) throw new TypeError('padMappings must be an array');
  const validTracks = tracks.map(validateTrack);
  const ids = new Set(validTracks.map(t => t.id));
  if (ids.size !== validTracks.length) throw new TypeError('Duplicate track IDs');
  const validPads = padMappings.map(validatePadMapping);
  const loopSeconds = (60 / b) * 4 * br;
  return Object.freeze({ bpm: b, bars: br, loopSeconds, tracks: Object.freeze(validTracks), padMappings: Object.freeze(validPads) });
}

export function trackId() { return `track-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }
