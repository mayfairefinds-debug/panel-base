/** Web Audio loop engine. Owns AudioContext, input routing, loop recording/playback, transport, metronome, sample one-shots and per-track mixing. */
export class LoopEngine {
  #context = null; #inputNode = null; #analyser = null; #masterGain = null;
  #stream = null; #recorder = null; #chunks = []; #tracks = new Map();
  #transportPlaying = false; #transportStart = 0; #transportOffset = 0; #lastBpm = 120;
  #metronomeOn = false; #metronomeTimer = null; #nextBeatTime = 0; #beatCount = 0;
  #sampleHits = []; #sampleRecording = false;

  get context() { return this.#context; }
  get analyser() { return this.#analyser; }
  get sampleRate() { return this.#context?.sampleRate ?? 44100; }
  get recording() { return this.#recorder !== null && this.#recorder.state === 'recording'; }
  get inputConnected() { return this.#inputNode !== null; }
  get transportPlaying() { return this.#transportPlaying; }
  get metronomeEnabled() { return this.#metronomeOn; }
  get sampleRecording() { return this.#sampleRecording; }

  async init() {
    if (this.#context) { if (this.#context.state === 'suspended') await this.#context.resume(); return; }
    this.#context = new AudioContext();
    this.#masterGain = this.#context.createGain();
    this.#masterGain.connect(this.#context.destination);
    this.#analyser = this.#context.createAnalyser();
    this.#analyser.fftSize = 2048;
  }

  async connectInput(stream) {
    await this.init();
    this.disconnectInput();
    this.#stream = stream;
    this.#inputNode = this.#context.createMediaStreamSource(stream);
    this.#inputNode.connect(this.#analyser);
  }

  disconnectInput() {
    if (this.#inputNode) { this.#inputNode.disconnect(); this.#inputNode = null; }
    this.#stream = null;
  }

  getInputLevel() {
    if (!this.#analyser) return 0;
    const data = new Uint8Array(this.#analyser.frequencyBinCount);
    this.#analyser.getByteTimeDomainData(data);
    let max = 0;
    for (let i = 0; i < data.length; i++) { const v = Math.abs(data[i] - 128) / 128; if (v > max) max = v; }
    return max;
  }

  startRecording() {
    if (!this.#stream) throw new Error('No input connected');
    if (this.#recorder && this.#recorder.state === 'recording') throw new Error('Already recording');
    this.#chunks = [];
    const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']
      .find(type => MediaRecorder.isTypeSupported(type)) || '';
    this.#recorder = new MediaRecorder(this.#stream, mimeType ? { mimeType } : {});
    this.#recorder.addEventListener('dataavailable', event => { if (event.data.size) this.#chunks.push(event.data); });
    this.#recorder.start(100);
  }

  async stopRecording() {
    if (!this.#recorder || this.#recorder.state === 'inactive') throw new Error('Not recording');
    return new Promise((resolve, reject) => {
      this.#recorder.addEventListener('stop', async () => {
        const blob = new Blob(this.#chunks, { type: this.#recorder?.mimeType || 'audio/webm' });
        this.#recorder = null; this.#chunks = [];
        if (!blob.size) { reject(new Error('No audio captured')); return; }
        try {
          const buffer = await this.#context.decodeAudioData(await blob.arrayBuffer());
          resolve(buffer);
        } catch (error) { reject(error); }
      }, { once: true });
      this.#recorder.stop();
    });
  }

  cancelRecording() {
    if (this.#recorder && this.#recorder.state !== 'inactive') this.#recorder.stop();
    this.#recorder = null; this.#chunks = [];
  }

  addTrack(id, buffer, { volume = 1, pan = 0 } = {}) {
    this.removeTrack(id);
    const gain = this.#context.createGain();
    gain.gain.value = volume;
    const panner = this.#context.createStereoPanner();
    panner.pan.value = pan;
    gain.connect(panner); panner.connect(this.#masterGain);
    this.#tracks.set(id, { buffer, gain, panner, source: null, playing: false, volume, muted: false });
  }

  playTrack(id) {
    const track = this.#tracks.get(id);
    if (!track || track.playing) return;
    const source = this.#context.createBufferSource();
    source.buffer = track.buffer; source.loop = true; source.connect(track.gain);
    source.start(); track.source = source; track.playing = true;
  }

  stopTrack(id) {
    const track = this.#tracks.get(id);
    if (!track?.playing) return;
    try { track.source.stop(); } catch { /* already stopped */ }
    track.source.disconnect(); track.source = null; track.playing = false;
  }

  toggleTrack(id) { const t = this.#tracks.get(id); if (t) t.playing ? this.stopTrack(id) : this.playTrack(id); }

  isPlaying(id) { return this.#tracks.get(id)?.playing ?? false; }

  setTrackVolume(id, volume) {
    const track = this.#tracks.get(id);
    if (!track) return;
    track.volume = Math.max(0, Math.min(1, volume));
    track.gain.gain.value = track.muted ? 0 : track.volume;
  }

  setTrackPan(id, pan) {
    const track = this.#tracks.get(id);
    if (track) track.panner.pan.value = Math.max(-1, Math.min(1, pan));
  }

  setTrackMuted(id, muted) {
    const track = this.#tracks.get(id);
    if (!track) return;
    track.muted = muted;
    track.gain.gain.value = muted ? 0 : track.volume;
  }

  removeTrack(id) {
    const track = this.#tracks.get(id);
    if (!track) return;
    if (track.playing) { try { track.source.stop(); } catch {} track.source.disconnect(); }
    track.gain.disconnect(); track.panner.disconnect();
    this.#tracks.delete(id);
  }

  playAll() { for (const id of this.#tracks.keys()) this.playTrack(id); }
  stopAll() { for (const id of this.#tracks.keys()) this.stopTrack(id); }

  setMasterVolume(volume) { if (this.#masterGain) this.#masterGain.gain.value = Math.max(0, Math.min(1, volume)); }

  getTrackBuffer(id) { return this.#tracks.get(id)?.buffer ?? null; }

  getTrackIds() { return [...this.#tracks.keys()]; }

  // --- Transport ---

  getPosition() {
    if (!this.#transportPlaying || !this.#context) return this.#transportOffset;
    return this.#context.currentTime - this.#transportStart + this.#transportOffset;
  }

  startTransport(bpm = 120) {
    if (this.#transportPlaying) return;
    this.#transportPlaying = true;
    this.#lastBpm = bpm;
    if (this.#context) this.#transportStart = this.#context.currentTime;
    for (const [id, track] of this.#tracks) {
      if (!track.muted) this.#playFromPosition(id, this.#transportOffset);
    }
    if (this.#metronomeOn) this.#startMetronome(bpm);
  }

  stopTransport() {
    if (!this.#transportPlaying) return;
    this.#transportOffset = this.getPosition();
    this.#transportPlaying = false;
    this.stopAll();
    this.#stopMetronome();
  }

  setPosition(time) {
    const was = this.#transportPlaying;
    if (was) this.stopTransport();
    this.#transportOffset = Math.max(0, time);
    if (was) this.startTransport(this.#lastBpm);
  }

  resetPosition() { this.setPosition(0); }

  #playFromPosition(id, position) {
    const track = this.#tracks.get(id);
    if (!track || track.playing) return;
    const source = this.#context.createBufferSource();
    source.buffer = track.buffer; source.loop = true; source.connect(track.gain);
    source.start(0, position % track.buffer.duration);
    track.source = source; track.playing = true;
  }

  // --- Metronome ---

  enableMetronome(on = true) { this.#metronomeOn = on; if (!on) this.#stopMetronome(); }

  #startMetronome(bpm) {
    this.#stopMetronome();
    this.#nextBeatTime = this.#context.currentTime;
    this.#beatCount = 0;
    this.#metronomeTimer = setInterval(() => this.#scheduleClicks(bpm), 25);
  }

  #scheduleClicks(bpm) {
    if (!this.#context) return;
    const lookahead = 0.1, interval = 60 / bpm;
    while (this.#nextBeatTime < this.#context.currentTime + lookahead) {
      const down = this.#beatCount % 4 === 0;
      const osc = this.#context.createOscillator();
      const g = this.#context.createGain();
      osc.frequency.value = down ? 1000 : 600;
      g.gain.value = down ? 0.4 : 0.2;
      osc.connect(g); g.connect(this.#masterGain);
      osc.start(this.#nextBeatTime);
      osc.stop(this.#nextBeatTime + 0.04);
      this.#nextBeatTime += interval;
      this.#beatCount++;
    }
  }

  #stopMetronome() { clearInterval(this.#metronomeTimer); this.#metronomeTimer = null; }

  // --- Sample one-shots ---

  async loadSample(file) {
    await this.init();
    return this.#context.decodeAudioData(await file.arrayBuffer());
  }

  playSampleOnce(buffer, volume = 1) {
    if (!this.#context) return null;
    const source = this.#context.createBufferSource();
    source.buffer = buffer;
    const g = this.#context.createGain(); g.gain.value = volume;
    source.connect(g); g.connect(this.#masterGain);
    source.start();
    source.addEventListener('ended', () => { source.disconnect(); g.disconnect(); });
    if (this.#sampleRecording) this.#sampleHits.push({ time: this.getPosition(), buffer });
    return source;
  }

  startSampleRecording() { this.#sampleHits = []; this.#sampleRecording = true; }

  stopSampleRecording() { this.#sampleRecording = false; return [...this.#sampleHits]; }

  async renderHitsToBuffer(hits, duration) {
    if (!hits.length) return null;
    const sr = this.sampleRate;
    const offline = new OfflineAudioContext(2, Math.ceil(duration * sr), sr);
    for (const hit of hits) {
      const src = offline.createBufferSource();
      src.buffer = hit.buffer; src.connect(offline.destination); src.start(hit.time);
    }
    return offline.startRendering();
  }

  // --- Region extraction ---

  extractRegion(buffer, startTime, endTime) {
    if (!this.#context) return null;
    const sr = buffer.sampleRate;
    const s = Math.max(0, Math.floor(startTime * sr));
    const e = Math.min(buffer.length, Math.ceil(endTime * sr));
    if (e <= s) return null;
    const len = e - s;
    const out = this.#context.createBuffer(buffer.numberOfChannels, len, sr);
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const src = buffer.getChannelData(ch), dst = out.getChannelData(ch);
      for (let i = 0; i < len; i++) dst[i] = src[s + i];
    }
    return out;
  }

  dispose() {
    this.#stopMetronome();
    this.#sampleRecording = false;
    for (const id of this.#tracks.keys()) this.removeTrack(id);
    this.cancelRecording();
    this.disconnectInput();
    if (this.#analyser) { this.#analyser.disconnect(); this.#analyser = null; }
    if (this.#masterGain) { this.#masterGain.disconnect(); this.#masterGain = null; }
    if (this.#context && this.#context.state !== 'closed') this.#context.close().catch(() => {});
    this.#context = null;
  }
}

/** Extract peak amplitudes from an AudioBuffer for waveform display. */
export function extractWaveform(buffer, samples = 200) {
  const data = buffer.getChannelData(0), result = new Float32Array(samples);
  const step = data.length / samples;
  for (let i = 0; i < samples; i++) {
    const start = Math.floor(i * step), end = Math.min(Math.floor((i + 1) * step), data.length);
    let peak = 0;
    for (let j = start; j < end; j++) { const v = Math.abs(data[j]); if (v > peak) peak = v; }
    result[i] = peak;
  }
  return result;
}

/** Draw waveform peaks into a canvas. Call on creation and when size changes. */
export function drawWaveform(canvas, peaks, { color = '#8bd9b2', playing = false } = {}) {
  const ctx = canvas.getContext('2d'), { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  const fill = playing ? color : `${color}88`;
  ctx.fillStyle = fill;
  const barW = width / peaks.length, center = height / 2;
  for (let i = 0; i < peaks.length; i++) {
    const h = Math.max(1, peaks[i] * height);
    ctx.fillRect(i * barW, center - h / 2, Math.max(1, barW - 0.5), h);
  }
}

/** Draw a multi-track timeline with beat grid, waveforms, playhead and optional selection region. */
export function drawTimeline(canvas, { tracks, bpm, position, selection, pixelsPerSecond, viewDuration, colors }) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  const rulerH = 22, trackH = tracks.length ? Math.min(48, (H - rulerH) / tracks.length) : 48;
  const c = { grid: '#333', gridBar: '#555', ruler: '#888', waveform: '#8bd9b2', waveformMuted: '#8bd9b244', playhead: '#e55', selection: 'rgba(100,160,255,0.2)', selBorder: '#6af', bg: '#111', trackBg: '#1a1a2e', ...colors };

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = c.bg; ctx.fillRect(0, 0, W, H);

  const beatSec = 60 / bpm, barSec = beatSec * 4;
  const pps = pixelsPerSecond || W / viewDuration;
  const dur = viewDuration || W / pps;

  // Beat grid
  ctx.strokeStyle = c.grid; ctx.lineWidth = 0.5;
  for (let t = 0; t < dur; t += beatSec) {
    const x = t * pps;
    const isBar = Math.abs(t / barSec - Math.round(t / barSec)) < 0.001;
    ctx.strokeStyle = isBar ? c.gridBar : c.grid;
    ctx.lineWidth = isBar ? 1 : 0.5;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }

  // Ruler
  ctx.fillStyle = c.ruler; ctx.font = '10px monospace'; ctx.textBaseline = 'top';
  for (let t = 0; t < dur; t += barSec) {
    const bar = Math.round(t / barSec) + 1;
    ctx.fillText(`${bar}`, t * pps + 3, 2);
  }
  const secs = Math.floor(dur);
  for (let s = 0; s <= secs; s += Math.max(1, Math.floor(5 / (pps / 60)))) {
    const m = Math.floor(s / 60), sec = s % 60;
    ctx.fillText(`${m}:${String(sec).padStart(2, '0')}`, s * pps + 3, 11);
  }

  // Track waveforms
  for (let i = 0; i < tracks.length; i++) {
    const t = tracks[i], y = rulerH + i * trackH;
    ctx.fillStyle = c.trackBg; ctx.fillRect(0, y, W, trackH - 1);
    if (!t.peaks) continue;
    ctx.fillStyle = t.muted ? c.waveformMuted : c.waveform;
    const trackW = t.duration * pps, barW = trackW / t.peaks.length, center = y + trackH / 2;
    // Draw looped copies across the view
    for (let offset = 0; offset < dur; offset += t.duration) {
      const ox = offset * pps;
      if (ox > W) break;
      for (let j = 0; j < t.peaks.length; j++) {
        const px = ox + j * barW;
        if (px > W) break;
        const h = Math.max(1, t.peaks[j] * (trackH - 4));
        ctx.fillRect(px, center - h / 2, Math.max(1, barW - 0.3), h);
      }
    }
    // Track label
    ctx.fillStyle = c.ruler; ctx.fillText(t.name || `Track ${i + 1}`, 4, y + 2);
  }

  // Selection region
  if (selection && selection.start !== selection.end) {
    const x1 = Math.min(selection.start, selection.end) * pps, x2 = Math.max(selection.start, selection.end) * pps;
    ctx.fillStyle = c.selection; ctx.fillRect(x1, rulerH, x2 - x1, H - rulerH);
    ctx.strokeStyle = c.selBorder; ctx.lineWidth = 1;
    ctx.strokeRect(x1, rulerH, x2 - x1, H - rulerH);
  }

  // Playhead
  if (position >= 0) {
    const x = (position % dur) * pps;
    ctx.strokeStyle = c.playhead; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    ctx.fillStyle = c.playhead;
    ctx.beginPath(); ctx.moveTo(x - 5, 0); ctx.lineTo(x + 5, 0); ctx.lineTo(x, 8); ctx.fill();
  }
}

/** Draw a live input level bar. */
export function drawLevelMeter(canvas, level) {
  const ctx = canvas.getContext('2d'), { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#333'; ctx.fillRect(0, 0, width, height);
  const w = level * width;
  ctx.fillStyle = level > 0.9 ? '#e55' : level > 0.6 ? '#eb5' : '#8bd9b2';
  ctx.fillRect(0, 0, w, height);
}
