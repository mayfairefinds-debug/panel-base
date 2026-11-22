/** Browser export adapter. Resolves theme colors before rasterization. No network. */
export async function rasterize(svg, { scale = 2, background = '#ffffff' } = {}) {
  if (!(svg instanceof SVGSVGElement)) throw new TypeError('An SVG chart is required');
  if (!Number.isFinite(scale) || scale <= 0 || scale > 8) throw new RangeError('Export scale must be between zero and eight');
  const copy = svg.cloneNode(true), originals = [svg, ...svg.querySelectorAll('*')], clones = [copy, ...copy.querySelectorAll('*')];
  originals.forEach((node, index) => { const computed = getComputedStyle(node); for (const property of ['fill', 'stroke', 'color', 'font-family', 'font-size', 'font-weight', 'opacity', 'fill-opacity', 'stroke-width']) clones[index].style.setProperty(property, computed.getPropertyValue(property)); });
  const box = svg.viewBox.baseVal, width = box.width || svg.clientWidth, height = box.height || svg.clientHeight;
  if (!(width > 0 && height > 0) || width * height * scale * scale > 32e6) throw new RangeError('Export dimensions exceed limit');
  copy.setAttribute('width', width); copy.setAttribute('height', height); copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
  try { const image = new Image(); image.src = url; await image.decode(); const canvas = document.createElement('canvas'); canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale); const context = canvas.getContext('2d'); context.fillStyle = background; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0, canvas.width, canvas.height); return canvas; } finally { URL.revokeObjectURL(url); }
}
export const canvasBlob = (canvas, type = 'image/png') => new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Image encoding failed')), type, .94));
export function download(blob, filename) { const url = URL.createObjectURL(blob), anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
/** Minimal single-page PDF encoder using the browser's JPEG raster. */
export async function canvasPDF(canvas) {
  const jpeg = new Uint8Array(await (await canvasBlob(canvas, 'image/jpeg')).arrayBuffer()), encode = text => new TextEncoder().encode(text);
  const width = 720, height = width * canvas.height / canvas.width, chunks = [encode('%PDF-1.4\n')], offsets = [0]; let length = chunks[0].length;
  const append = bytes => { chunks.push(bytes); length += bytes.length; };
  const object = (id, body, stream) => { offsets[id] = length; append(encode(`${id} 0 obj\n${body}${stream ? '\nstream\n' : '\nendobj\n'}`)); if (stream) { append(stream); append(encode('\nendstream\nendobj\n')); } };
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, '<< /Type /Pages /Count 1 /Kids [3 0 R] >>');
  object(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Image 4 0 R >> >> /Contents 5 0 R >>`);
  object(4, `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  const commands = encode(`q ${width} 0 0 ${height} 0 0 cm /Image Do Q`); object(5, `<< /Length ${commands.length} >>`, commands);
  const xref = length; append(encode(`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)); return new Blob(chunks, { type: 'application/pdf' });
}
export function encodeView(value) { const bytes = new TextEncoder().encode(JSON.stringify(value)); if (bytes.length > 24000) throw new RangeError('View exceeds share-link limit; export a file instead'); return btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join('')).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''); }
export function decodeView(encoded) { if (encoded.length > 32000) throw new RangeError('Share link exceeds limit'); const base64 = encoded.replaceAll('-', '+').replaceAll('_', '/'); return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(base64), character => character.charCodeAt(0)))); }
