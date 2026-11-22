function jpeg(canvas, quality) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (!blob) { reject(new Error('The camera could not produce a photo. Try again.')); return; }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('Could not read this photo.'));
    reader.readAsDataURL(blob);
  }, 'image/jpeg', quality));
}
export function zoomCrop(width, height, zoom = 1) {
  const factor = Math.min(4, Math.max(1, Number(zoom) || 1));
  const cropWidth = width / factor, cropHeight = height / factor;
  return { x: (width - cropWidth) / 2, y: (height - cropHeight) / 2, width: cropWidth, height: cropHeight };
}
export function focusPoint(bounds, clientX, clientY, zoom = 1) {
  if (!bounds.width || !bounds.height || clientX < bounds.left || clientY < bounds.top || clientX > bounds.left + bounds.width || clientY > bounds.top + bounds.height) return null;
  const factor = Math.min(4, Math.max(1, Number(zoom) || 1));
  return { x: .5 + ((clientX - bounds.left) / bounds.width - .5) / factor,
    y: .5 + ((clientY - bounds.top) / bounds.height - .5) / factor };
}
export async function requestFocus(track, point, supported = {}) {
  if (!track || track.readyState === 'ended') return { kind: 'unsupported', message: 'Reconnect this camera to use focus.' };
  const capabilities = track.getCapabilities?.() || {};
  const modes = capabilities.focusMode || [];
  const mode = modes.includes('single-shot') ? 'single-shot' : modes.includes('continuous') ? 'continuous' : null;
  if (!mode || typeof track.applyConstraints !== 'function') return { kind: 'unsupported', message: 'Focus control is not available for this camera in the browser.' };
  const previous = track.getConstraints?.() || {};
  const constraints = { ...previous, focusMode: mode };
  let targeted = supported.pointsOfInterest === true;
  try {
    await track.applyConstraints({ ...constraints, ...(targeted ? { pointsOfInterest: [point] } : {}) });
  } catch {
    if (!targeted) return { kind: 'failed', message: 'The camera could not adjust focus. Try again.' };
    targeted = false;
    try { await track.applyConstraints(constraints); }
    catch { return { kind: 'failed', message: 'The camera could not adjust focus. Try again.' }; }
  }
  const settings = track.getSettings?.() || {};
  if (settings.focusMode !== mode) return { kind: 'unsupported', message: 'This camera did not accept focus control in the browser.' };
  const applied = settings.pointsOfInterest?.[0];
  if (targeted && applied && Math.abs(applied.x - point.x) < .01 && Math.abs(applied.y - point.y) < .01) {
    return { kind: 'point', message: 'Focus point requested' };
  }
  return { kind: 'auto', message: mode === 'single-shot' ? 'Autofocus requested; this camera chooses the focus area.' : 'Autofocus enabled; this camera chooses the focus area.' };
}
export function frame(video, zoom = 1) {
  if (!video || video.readyState < 2 || !video.videoWidth) throw new Error('Wait for the camera preview before taking a photo.');
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth; canvas.height = video.videoHeight;
  const crop = zoomCrop(video.videoWidth, video.videoHeight, zoom);
  canvas.getContext('2d').drawImage(video, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
  return canvas;
}
export async function photoFromCanvas(canvas) {
  const original = await jpeg(canvas, .92);
  const small = document.createElement('canvas');
  const ratio = Math.min(1, 1600 / Math.max(canvas.width, canvas.height));
  small.width = Math.round(canvas.width * ratio); small.height = Math.round(canvas.height * ratio);
  small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
  const ai = await jpeg(small, .82);
  return { id: crypto.randomUUID(), original, ai };
}
export async function photoFromFile(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose JPEG, PNG, or WebP photos.');
  if (file.size > 25 * 1024 * 1024) throw new Error('Choose a photo smaller than 25 MB.');
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas'); canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await photoFromCanvas(canvas);
  } finally { image.close(); }
}
