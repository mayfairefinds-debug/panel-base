const freeze = value => { if(value && typeof value === 'object'){Object.values(value).forEach(freeze); Object.freeze(value);}return value;};
export function normalizeInk(value) {
  if (!value || !Number.isFinite(value.width) || !Number.isFinite(value.height) || value.width <= 0 || value.height <= 0 || value.width > 4096 || value.height > 4096 || !Array.isArray(value.strokes)) throw new TypeError('Invalid ink document');
  let count = 0;
  const strokes = value.strokes.map(stroke => {
    if (!stroke || !Array.isArray(stroke.points) || !stroke.points.length) throw new TypeError('Invalid ink stroke');
    const points = stroke.points.map(point => {
      if (++count > 24000 || ![point.x, point.y, point.p, point.t].every(Number.isFinite)) throw new TypeError('Ink exceeds limits or contains invalid points');
      return { x: Math.max(0, Math.min(value.width, point.x)), y: Math.max(0, Math.min(value.height, point.y)), p: Math.max(0, Math.min(1, point.p)), t: Math.max(0, point.t) };
    });
    return { pointer: ['pen', 'touch', 'mouse'].includes(stroke.pointer) ? stroke.pointer : 'mouse', points };
  });
  return freeze({ width: value.width, height: value.height, strokes });
}
