/** Clip and song arrangement data model. Pure data; no audio or DOM. */

export function clipId() { return `clip-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }

export function createClip({ name, trackSnapshots, bpm = 120, duration, tags = [], refs = [] }) {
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
    tags: Object.freeze(validTags(tags)),
    refs: Object.freeze(validRefs(refs)),
    createdAt: Date.now(),
  });
}

function validTags(tags) {
  if (!Array.isArray(tags)) return [];
  return [...new Set(tags.filter(t => typeof t === 'string' && t.trim()).map(t => t.trim().slice(0, 60)))].slice(0, 20);
}

function validRefs(refs) {
  if (!Array.isArray(refs)) return [];
  return refs.filter(r => r && typeof r.id === 'string' && r.id && typeof r.kind === 'string').map(r => Object.freeze({
    id: r.id,
    kind: r.kind,
    label: String(r.label || '').slice(0, 120),
  })).slice(0, 50);
}

export function addClipTag(clip, tag) {
  const t = String(tag).trim().slice(0, 60);
  if (!t || clip.tags.includes(t)) return clip;
  return { ...clip, tags: Object.freeze([...clip.tags, t]) };
}

export function removeClipTag(clip, tag) {
  const next = clip.tags.filter(t => t !== tag);
  if (next.length === clip.tags.length) return clip;
  return { ...clip, tags: Object.freeze(next) };
}

export function addClipRef(clip, ref) {
  if (clip.refs.some(r => r.id === ref.id && r.kind === ref.kind)) return clip;
  const entry = Object.freeze({ id: ref.id, kind: ref.kind, label: String(ref.label || '').slice(0, 120) });
  return { ...clip, refs: Object.freeze([...clip.refs, entry]) };
}

export function removeClipRef(clip, refId) {
  const next = clip.refs.filter(r => r.id !== refId);
  if (next.length === clip.refs.length) return clip;
  return { ...clip, refs: Object.freeze(next) };
}

export function clipsByTag(clips, tag) {
  return clips.filter(c => c.tags.includes(tag));
}

export function allClipTags(clips) {
  const tags = new Set();
  for (const c of clips) for (const t of c.tags) tags.add(t);
  return [...tags].sort();
}

export function formatDuration(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60), ms = Math.floor((seconds % 1) * 10);
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}.${ms}` : `${s}.${ms}s`;
}
