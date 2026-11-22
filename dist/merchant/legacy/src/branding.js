export function branding(values = {}) {
  const source = values && typeof values === 'object' ? values : {};
  const logoUrl = typeof source.logoUrl === 'string' && /^https:\/\/cdn\.shopify\.com\//i.test(source.logoUrl) ? source.logoUrl.slice(0, 2000) : '';
  return { name: typeof source.name === 'string' ? source.name.trim().slice(0, 100) : '', logoUrl,
    tagline: typeof source.tagline === 'string' ? source.tagline.trim().slice(0, 140) : '',
    accent: /^#[0-9a-f]{6}$/i.test(source.accent || '') ? source.accent : '#08786c',
    background: /^#[0-9a-f]{6}$/i.test(source.background || '') ? source.background : '#122d29',
    logoFit: source.logoFit === 'cover' ? 'cover' : 'contain',
    logoPadding: Number.isFinite(Number(source.logoPadding)) ? Math.min(25, Math.max(0, Number(source.logoPadding))) : 8,
    logoKey: typeof source.logoKey === 'string' && /^[a-f0-9-]{36}\/[a-f0-9-]{36}\/business-logo\.png$/.test(source.logoKey) ? source.logoKey : '',
    bannerKey: assetKey(source.bannerKey, 'business-banner'), lightLogoKey: assetKey(source.lightLogoKey, 'logo-light'), darkLogoKey: assetKey(source.darkLogoKey, 'logo-dark'),
    links: (Array.isArray(source.links) ? source.links : []).filter(v => v && storeLink(v.url)).slice(0, 8).map(v => ({ label: String(v.label || 'Store').trim().slice(0, 60), url: storeLink(v.url) })),
    source: ['manual', 'shopify'].includes(source.source) ? source.source : '', dismissed: source.dismissed === true, importAttempted: source.importAttempted === true };
}
function assetKey(value, name) { return typeof value === 'string' && new RegExp(`^[a-f0-9-]{36}/[a-f0-9-]{36}/${name}\\.png$`).test(value) ? value : ''; }
export function storeLink(value) { try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href.slice(0, 2000) : ''; } catch { return ''; } }
export function mergeImportedBrand(current, shop) {
  const existing = branding(current);
  if (existing.importAttempted || existing.source === 'manual') return existing;
  return branding({ ...existing, importAttempted: true, name: existing.name || shop?.name || '',
    logoUrl: existing.logoKey || existing.logoUrl ? existing.logoUrl : shop?.logoUrl || '', source: existing.source || (shop?.name || shop?.logoUrl ? 'shopify' : '') });
}
export function businessInitials(name) { return String(name || 'Your business').trim().split(/\s+/).slice(0, 2).map(v => v[0]).join('').toUpperCase(); }
export function brandInk(color) {
  const rgb = color.slice(1).match(/../g).map(v => { const n = parseInt(v, 16) / 255; return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; });
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722 > .179 ? '#142d26' : '#ffffff';
}

export async function prepareLogo(file, slot = 'primary') {
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error('Choose a PNG, JPEG or WebP logo under 5 MB.');
  const image = await createImageBitmap(file);
  try { const canvas = document.createElement('canvas'); let scale = slot === 'banner' ? Math.min(1, 1200 / image.width, 450 / image.height) : Math.min(1, 256 / Math.max(image.width, image.height));
    for (let attempt = 0; attempt < 5; attempt++) { canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale)); canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height); const value = canvas.toDataURL('image/png').split(',')[1]; if (value.length <= 349520) return value; scale *= .72; }
    throw new Error('This image is too detailed. Try a smaller image.');
  } finally { image.close(); }
}
