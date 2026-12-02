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

/** Encode supplied RGBA pixels directly, preserving even low-alpha RGB bytes.
 * Native deflate provides compression; no canvas premultiplication round trip.
 */
export async function rgbaPNG({width,height,pixels}) {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>524288||!Array.isArray(pixels)||pixels.length!==width*height||Array.from(pixels).some(v=>!Number.isInteger(v)||v<0||v>0xffffffff))throw new Error('Invalid RGBA export');
  if(typeof CompressionStream!=='function')throw new Error('Lossless pixel PNG export needs native deflate support');
  const raw=new Uint8Array((width*4+1)*height);let offset=0;
  for(let y=0;y<height;y++){raw[offset++]=0;for(let x=0;x<width;x++){const v=pixels[y*width+x];raw[offset++]=v>>>24;raw[offset++]=(v>>>16)&255;raw[offset++]=(v>>>8)&255;raw[offset++]=v&255;}}
  const compressed=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const chunk=(type,data)=>{
    const bytes=new Uint8Array(data.length+12),view=new DataView(bytes.buffer);view.setUint32(0,data.length);bytes.set(new TextEncoder().encode(type),4);bytes.set(data,8);let crc=0xffffffff;
    for(let i=4;i<bytes.length-4;i++){crc^=bytes[i];for(let bit=0;bit<8;bit++)crc=(crc&1)?(crc>>>1)^0xedb88320:crc>>>1;}
    view.setUint32(bytes.length-4,(crc^0xffffffff)>>>0);return bytes;
  };
  const header=new Uint8Array(13),view=new DataView(header.buffer);view.setUint32(0,width);view.setUint32(4,height);header[8]=8;header[9]=6;
  return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',compressed),chunk('IEND',new Uint8Array())],{type:'image/png'});
}
