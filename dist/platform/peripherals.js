export const stopStream = stream => stream?.getTracks().forEach(track => track.stop());
export function mediaError(error) { return ({ NotAllowedError: 'Permission was denied. Your originals have not changed.', NotFoundError: 'No matching input device is connected.', NotReadableError: 'The device is busy or unavailable.', OverconstrainedError: 'The selected device is no longer available.' })[error.name] || error.message || 'Capture failed'; }
/** Owns one stream. Late permission results are stopped after cancellation. */
export class MediaCapture {
  #media; #generation = 0; #stream; #recorder; #result; #timer;
  constructor({ mediaDevices = navigator.mediaDevices, Recorder = globalThis.MediaRecorder } = {}) { this.#media = mediaDevices; this.Recorder = Recorder; }
  get stream() { return this.#stream; }
  async devices() { return this.#media?.enumerateDevices ? this.#media.enumerateDevices() : []; }
  async open(kind, deviceId = '') {
    this.cancel(); if (!this.#media?.getUserMedia) throw new Error('Device capture needs HTTPS or localhost and a supported browser');
    const generation = this.#generation, constraint = deviceId ? { deviceId: { exact: deviceId } } : true;
    const stream = await this.#media.getUserMedia(kind === 'audio' ? { audio: constraint, video: false } : { video: constraint, audio: false });
    if (generation !== this.#generation) { stopStream(stream); throw new DOMException('Capture cancelled', 'AbortError'); }
    this.#stream = stream; return stream;
  }
  async record(deviceId, { maxDuration = 120000, onLimit = () => {} } = {}) {
    if (!this.Recorder) throw new Error('Audio recording is not available in this browser');
    const stream = await this.open('audio', deviceId), chunks = [];
    try {
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(type => this.Recorder.isTypeSupported(type));
      const recorder = new this.Recorder(stream, mimeType ? { mimeType } : {}); this.#recorder = recorder;
      this.#result = new Promise((resolve, reject) => {
        let failure;
        recorder.addEventListener('dataavailable', event => { if (event.data.size) chunks.push(event.data); });
        recorder.addEventListener('error', event => { failure = event.error || new Error('Recording failed'); });
        recorder.addEventListener('stop', () => { clearTimeout(this.#timer); stopStream(stream); if (this.#stream === stream) this.#stream = undefined; const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }); blob.size ? resolve(blob) : reject(failure || new Error('No audio was captured')); }, { once: true });
      });
      this.#result.catch(() => {}); recorder.start(1000); this.#timer = setTimeout(() => { if (recorder.state !== 'inactive') { recorder.stop(); onLimit(); } }, maxDuration); return stream;
    } catch (error) { stopStream(stream); this.#stream = undefined; throw error; }
  }
  async stopRecording() { if (!this.#recorder || !this.#result) throw new Error('No recording is active'); if (this.#recorder.state !== 'inactive') this.#recorder.stop(); const result = this.#result; this.#recorder = undefined; this.#result = undefined; return result; }
  cancel() { this.#generation++; clearTimeout(this.#timer); if (this.#recorder?.state !== undefined && this.#recorder.state !== 'inactive') this.#recorder.stop(); this.#recorder = undefined; this.#result = undefined; stopStream(this.#stream); this.#stream = undefined; }
  dispose() { this.cancel(); }
}
export async function cameraFrame(video) {
  if (!video.videoWidth || !video.videoHeight) throw new Error('Wait for the camera preview');
  const ratio = Math.min(1, 1920 / video.videoWidth), canvas = document.createElement('canvas'); canvas.width = Math.round(video.videoWidth * ratio); canvas.height = Math.round(video.videoHeight * ratio); canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Photo capture failed')), 'image/jpeg', .92));
}
/** Derivative PCM for local ASR. The original recorded Blob is never replaced. */
export async function audioWAV(blob) {
  const context = new AudioContext();
  try {
    const audio = await context.decodeAudioData(await blob.arrayBuffer()), rate = 16000, samples = Math.ceil(audio.duration * rate);
    if (audio.duration > 125) throw new Error('Local transcription supports clips up to two minutes');
    const buffer = new ArrayBuffer(44 + samples * 2), view = new DataView(buffer), write = (at, text) => [...text].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
    write(0, 'RIFF'); view.setUint32(4, 36 + samples * 2, true); write(8, 'WAVEfmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); write(36, 'data'); view.setUint32(40, samples * 2, true);
    const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));
    for (let i = 0; i < samples; i++) { const index = Math.min(audio.length - 1, Math.floor(i * audio.sampleRate / rate)), value = channels.reduce((sum, channel) => sum + channel[index], 0) / channels.length; view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, value)) * 32767, true); }
    return new Blob([buffer], { type: 'audio/wav' });
  } finally { await context.close(); }
}
