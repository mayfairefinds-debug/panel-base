/** Bounded public image references; source identity and metadata stay explicit. */
export function imageInspection(input = {}) {
  const plain = (value, keys) => {
    if (!value || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value)) || Object.keys(value).some(key => !keys.includes(key))) throw new TypeError('Invalid image inspection configuration');
  };
  const text = (value, max) => { if (typeof value !== 'string' || !value.trim() || value.length > max) throw new TypeError('Invalid image identity or label'); return value; };
  plain(input, ['images', 'view', 'selectedIds']);
  const view = input.view ?? 'single';
  if (!['single', 'compare'].includes(view)) throw new TypeError('Unknown image inspection view');
  if (!Array.isArray(input.images ?? []) || (input.images?.length ?? 0) > 24) throw new TypeError('Use at most 24 images');
  const ids = new Set();
  const images = (input.images ?? []).map(value => {
    plain(value, ['id', 'label', 'alt', 'url']);
    const id = text(value.id, 200), label = text(value.label, 200);
    if (ids.has(id)) throw new TypeError('Duplicate image source ID'); ids.add(id);
    let url = null;
    if (value.url !== null && value.url !== undefined) {
      const checked = new URL(text(value.url, 2048));
      if (checked.protocol !== 'https:' || checked.username || checked.password) throw new TypeError('Public images require HTTPS without credentials');
      url = checked.href;
    }
    return Object.freeze({ id, label, alt: text(value.alt ?? label, 1000), url });
  });
  const selection = input.selectedIds ?? [];
  if (!Array.isArray(selection) || selection.length > 2 || selection.some(id => !ids.has(id) && !(id === null && !images.length))) throw new TypeError('Select listed image source IDs');
  return Object.freeze({ images: Object.freeze(images), view, selectedIds: Object.freeze([selection[0] ?? images[0]?.id ?? null, selection[1] ?? images[1]?.id ?? images[0]?.id ?? null]) });
}
