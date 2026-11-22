/** Display-only public catalogs. These values never authorize payment or usage. */
export function monetizationCatalog(value = { resources: [], packs: [] }) {
  if (!value || !Array.isArray(value.resources) || !Array.isArray(value.packs) || value.resources.length > 100 || value.packs.length > 100) throw new TypeError('Use up to 100 resources and packs');
  const id = value => {
    if (typeof value !== 'string' || !/^[a-z][a-z0-9_-]{0,63}$/.test(value)) throw new TypeError('Invalid catalog ID');
    return value;
  };
  const text = (value, max, empty = false) => {
    if (typeof value !== 'string' || value.length > max || !empty && !value.trim()) throw new TypeError('Invalid catalog text');
    return value;
  };
  const resourceIds = new Set(), packIds = new Set();
  const resources = value.resources.map(resource => {
    const key = id(resource?.id);
    if (resourceIds.has(key) || !['consumable', 'entitlement'].includes(resource.kind)) throw new TypeError('Duplicate resource or unsupported kind');
    resourceIds.add(key);
    return Object.freeze({ id: key, label: text(resource.label, 120), kind: resource.kind, description: text(resource.description ?? '', 500, true) });
  });
  const packs = value.packs.map(pack => {
    const key = id(pack?.id);
    if (packIds.has(key) || !Array.isArray(pack.contents) || !pack.contents.length || pack.contents.length > 100) throw new TypeError('Duplicate pack or invalid contents');
    packIds.add(key);
    const used = new Set();
    const contents = pack.contents.map(item => {
      const resourceId = id(item?.resourceId);
      if (!resourceIds.has(resourceId) || used.has(resourceId) || !Number.isSafeInteger(item.quantity) || item.quantity <= 0) throw new TypeError('Invalid pack resource or quantity');
      used.add(resourceId);
      return Object.freeze({ resourceId, quantity: item.quantity });
    });
    return Object.freeze({ id: key, title: text(pack.title, 120), description: text(pack.description ?? '', 500, true), contents: Object.freeze(contents), priceLabel: pack.priceLabel === null || pack.priceLabel === undefined ? null : text(pack.priceLabel, 80) });
  });
  return Object.freeze({ resources: Object.freeze(resources), packs: Object.freeze(packs) });
}
