import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { normalizeInk } from '../dist/core/ink.js';

let running = 0, capabilities;
const script = readFile(new URL('./windows-recognition.ps1', import.meta.url), 'utf8');
export function validateRecognition(input) {
  if (!input || !['ink', 'audio', 'image', 'capabilities'].includes(input.kind)) throw new TypeError('Unsupported recognition input');
  const data = { kind: input.kind, language: String(input.language || 'en-US') };
  if (!/^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8}){0,3}$/.test(data.language)) throw new TypeError('Invalid language tag');
  if (data.kind === 'ink') { data.ink = normalizeInk(input.ink); if (!data.ink.strokes.length) throw new TypeError('Ink strokes are required'); }
  if (['audio', 'image'].includes(data.kind)) {
    if (typeof input.base64 !== 'string' || input.base64.length > 11e6 || !/^[a-zA-Z0-9+/]*={0,2}$/.test(input.base64)) throw new TypeError('Invalid attachment encoding or size');
    const bytes = Buffer.from(input.base64, 'base64');
    if (data.kind === 'audio' && (bytes.length < 44 || bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE' || bytes.readUInt16LE(20) !== 1 || bytes.readUInt16LE(22) !== 1 || bytes.readUInt32LE(24) !== 16000 || bytes.readUInt16LE(34) !== 16 || bytes.length > 4.1e6)) throw new TypeError('Local speech expects mono 16kHz 16-bit PCM WAV, up to two minutes');
    data.base64 = input.base64;
  }
  return data;
}
export async function windowsRecognize(input, { signal } = {}) {
  const data = validateRecognition(input);
  if (process.platform !== 'win32') throw new Error('Windows recognition is unavailable on this host; use a browser on-device recognizer or configure another adapter');
  if (running >= 2) throw new Error('Local recognition is busy; try again shortly');
  running++;
  try {
    const source = await script;
    return await new Promise((resolve, reject) => {
      // Fixed project code is passed as a command; input travels only on stdin.
      // No shell interpolation, execution-policy change, user command or file path.
      const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-STA', '-Command', source], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], signal });
      let output = '', errors = '', exceeded = false;
      const timer = setTimeout(() => child.kill(), 60000);
      child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
      child.stdout.on('data', chunk => { output += chunk; if (output.length > 1e6) { exceeded = true; child.kill(); } });
      child.stderr.on('data', chunk => { if (errors.length < 4000) errors += chunk; });
      child.once('error', error => { clearTimeout(timer); reject(error); });
      child.once('close', () => { clearTimeout(timer); try { if (exceeded) throw new Error('Recognizer output exceeded limit'); const result = JSON.parse(output.trim()); if (result.error) throw new Error(result.error); resolve(result); } catch (error) { reject(new Error(output.trim() ? error.message : errors.trim() || 'Local recognition timed out or was unavailable')); } });
      child.stdin.on('error', () => {}); child.stdin.end(JSON.stringify(data));
    });
  } finally { running--; }
}
const json = (response, status, data) => response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).end(JSON.stringify(data));
export async function recognitionRoute(request, response, port) {
  const allowedHosts = [`127.0.0.1:${port}`, `localhost:${port}`], host = request.headers.host;
  if (!allowedHosts.includes(host) || request.headers.origin && request.headers.origin !== `http://${host}` || request.headers['sec-fetch-site'] === 'cross-site') { json(response, 403, { error: 'Local recognition only accepts same-origin loopback requests' }); return; }
  if (request.method === 'GET') {
    try { capabilities ||= windowsRecognize({ kind: 'capabilities' }).catch(error => { capabilities = undefined; return { ink: false, audio: false, image: false, engine: 'Unavailable', error: error.message }; }); json(response, 200, await capabilities); } catch (error) { json(response, 503, { error: error.message }); } return;
  }
  if (request.method !== 'POST') { json(response, 405, { error: 'Use GET or POST' }); return; }
  if (!request.headers.origin || !request.headers['content-type']?.startsWith('application/json')) { json(response, 403, { error: 'An explicit same-origin JSON request is required' }); return; }
  const abort = new AbortController(); response.on('close', () => { if (!response.writableEnded) abort.abort(); });
  try {
    const body = await new Promise((resolve, reject) => {
      const chunks = []; let size = 0, failed = false;
      request.on('data', chunk => { size += chunk.length; if (size > 12e6) { if (!failed) reject(new RangeError('Recognition input exceeds 12 MB')); failed = true; chunks.length = 0; } else if (!failed) chunks.push(chunk); });
      request.on('end', () => { if (!failed) { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new TypeError('Invalid JSON input')); } } }); request.on('error', reject);
    });
    const data = validateRecognition(body); if (data.kind === 'image') throw new Error('This Windows bridge supports ink and audio. Photo originals can be retained or sent to an opted-in OCR provider.');
    json(response, 200, await windowsRecognize(data, { signal: abort.signal }));
  } catch (error) { if (!response.destroyed) json(response, error instanceof TypeError ? 400 : error instanceof RangeError ? 413 : 503, { error: error.message }); }
}
