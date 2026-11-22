import { audioWAV } from './peripherals.js';
import { browserSpeech } from './speech.js';

export async function recognitionCapabilities({ signal, fetcher = fetch, Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition } = {}) {
  let native = { ink: false, audio: false, image: false, engine: 'No local bridge' };
  try { const response = await fetcher('/api/local-recognition', { signal, credentials: 'omit' }); if (response.ok) native = await response.json(); } catch (error) { if (error.name === 'AbortError') throw error; }
  // Native availability probes can initialize OS/browser speech services. Defer them
  // to explicit conversion in browserSpeech(), rather than running during mount.
  return { ...native, browserInk: Boolean(globalThis.navigator?.createHandwritingRecognizer), browserAudio: false, browserAudioUnchecked: Boolean(Recognition?.available), audio: Boolean(native.audio) };
}
export async function recognizeInput({ kind, source, blob, language = 'en-US', mode = 'local', endpoint = '', consent = false, signal }) {
  if (mode === 'online' && !consent) throw new Error('Online recognition requires explicit opt-in before sending this original');
  if (kind === 'audio' && mode === 'online' && !endpoint.trim()) return browserSpeech(blob, { language, local: false, consent, signal });
  if (mode === 'online' && !endpoint.trim()) throw new Error('Handwriting and image conversion need a configured HTTPS recognition endpoint');
  if (kind === 'audio' && mode === 'local') { try { return await browserSpeech(blob, { language, local: true, signal }); } catch (error) { if (error.name === 'AbortError') throw error; } }
  if (mode === 'local' && kind === 'ink' && navigator.createHandwritingRecognizer) {
    const recognizer = await navigator.createHandwritingRecognizer({ languages: [language] });
    try { const drawing = recognizer.startDrawing({ recognitionType: 'text', inputType: 'pen', alternatives: 3 }); for (const stroke of source.ink.strokes) { const input = new HandwritingStroke(); stroke.points.forEach(point => input.addPoint({ x: point.x, y: point.y, t: point.t })); drawing.addStroke(input); } const candidates = await drawing.getPrediction(); if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError'); if (!candidates[0]?.text) throw new Error('No handwriting text was recognized'); return { text: candidates[0].text, provider: 'On-device browser handwriting', alternatives: candidates.map(candidate => candidate.text) }; } finally { recognizer.finish(); }
  }
  let url;
  if (mode === 'online') {
    url = new URL(endpoint); if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Use an HTTPS recognition endpoint without credentials in its URL');
  } else url = new URL('/api/local-recognition', location.href);
  const data = { kind, language };
  if (kind === 'ink') data.ink = source.ink;
  else {
    if (!(blob instanceof Blob)) throw new Error('Original attachment is unavailable');
    const input = mode === 'local' && kind === 'audio' ? await audioWAV(blob) : blob;
    const bytes = new Uint8Array(await input.arrayBuffer()); let binary = '';
    for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
    data.base64 = btoa(binary); data.mime = input.type;
  }
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer', body: JSON.stringify(data), signal });
  const result = await response.json(); if (!response.ok) throw new Error(result.error || `Recognition failed (${response.status})`);
  if (typeof result.text !== 'string' || !result.text.trim()) throw new Error('No text was recognized. The original is unchanged; you can add a manual transcription.');
  return { text: result.text, provider: String(result.provider || (mode === 'local' ? 'On-device recognizer' : url.hostname)), alternatives: result.alternatives || [] };
}
