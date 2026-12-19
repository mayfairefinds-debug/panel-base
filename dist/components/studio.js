import { element, text } from '../atoms/ui.js';
import { button, slider, select, field, toggle, stepper, input } from '../atoms/inputs.js';
import { stack, divider, scrollArea } from '../atoms/layout.js';
import { STUDIO_LIMITS, trackId } from '../core/audio-studio.js';
import { createClip, formatDuration, addClipTag, removeClipTag, addClipRef, removeClipRef, allClipTags, clipsByTag } from '../core/song-builder.js';
import { LoopEngine, extractWaveform, drawWaveform, drawLevelMeter, drawTimeline } from '../platform/audio-engine.js';
import { MidiAccess, MPK_MINI_PADS, noteLabel } from '../platform/midi.js';
import { MediaCapture, mediaError } from '../platform/peripherals.js';
import { InputBindings, midiToInput } from '../platform/input-bindings.js';
import { bindable, bindingList } from '../atoms/input-bind.js';

export function createStudio() {
  const engine = new LoopEngine();
  const midi = new MidiAccess();
  const capture = new MediaCapture();
  const bindings = new InputBindings();
  const controller = new AbortController();
  const { signal } = controller;

  let tracks = [];
  let padAssignments = new Map(); // padIndex → { type:'track', trackId } | { type:'sample', index }
  let samples = []; // [{ name, buffer }]
  let clips = []; // saved clips
  let bpm = 120;
  let activePad = -1;
  let meterFrame = 0;
  let timelineFrame = 0;
  let selectionRange = null; // { start, end } in seconds
  let selecting = false;

  // --- Status ---
  const status = element('p', { role: 'status', style: { margin: '0', fontSize: '13px', opacity: '0.7' } }, 'Select an audio input to begin.');
  function setStatus(msg) { status.textContent = msg; }

  // --- Audio input section ---
  const inputSelect = select([], { label: 'Audio input', onChange: () => {} });
  const levelCanvas = element('canvas', { width: 200, height: 12, style: { width: '100%', height: '12px', borderRadius: '4px' }, 'aria-label': 'Input level' });
  const connectBtn = button('Connect', { variant: 'primary' });

  async function refreshInputs() {
    try {
      const devices = await capture.devices();
      const audioInputs = devices.filter(d => d.kind === 'audioinput');
      inputSelect.replaceChildren(
        element('option', { value: '' }, audioInputs.length ? 'Choose audio input…' : 'No audio inputs found'),
        ...audioInputs.map(d => element('option', { value: d.deviceId }, d.label || `Input ${d.deviceId.slice(0, 8)}`))
      );
    } catch { inputSelect.replaceChildren(element('option', { value: '' }, 'Cannot list devices')); }
  }

  connectBtn.addEventListener('click', async () => {
    const deviceId = inputSelect.value;
    if (!deviceId) { setStatus('Select an audio input first.'); return; }
    try {
      connectBtn.disabled = true; setStatus('Requesting audio permission…');
      const stream = await capture.open('audio', deviceId);
      await engine.connectInput(stream);
      setStatus('Audio input connected. Ready to record.');
      startLevelMeter();
      await refreshInputs();
    } catch (error) { setStatus(mediaError(error)); }
    finally { connectBtn.disabled = false; }
  }, { signal });

  function startLevelMeter() {
    cancelAnimationFrame(meterFrame);
    (function tick() {
      if (signal.aborted) return;
      drawLevelMeter(levelCanvas, engine.getInputLevel());
      meterFrame = requestAnimationFrame(tick);
    })();
  }

  const inputSection = stack([
    text('Audio Input', { kind: 'heading', level: 3 }),
    stack([field('Device', inputSelect), connectBtn], { direction: 'row', gap: '8px' }),
    levelCanvas,
  ], { gap: '6px' });

  // --- MIDI section ---
  const midiStatus = element('small', { style: { opacity: '0.7' } }, midi.available ? 'Not connected' : 'Web MIDI unavailable in this browser');
  const midiDeviceList = element('div', { style: { fontSize: '13px' } });
  const midiConnectBtn = button('Connect MIDI');
  midiConnectBtn.disabled = !midi.available;

  midiConnectBtn.addEventListener('click', async () => {
    try {
      midiConnectBtn.disabled = true; midiStatus.textContent = 'Requesting MIDI access…';
      await midi.requestAccess();
      refreshMidiDevices();
      midi.onStateChange(() => refreshMidiDevices());
      midi.onMessage(handleMidiMessage);
      midiStatus.textContent = 'MIDI connected';
    } catch (error) { midiStatus.textContent = `MIDI error: ${error.message}`; }
    finally { midiConnectBtn.disabled = false; }
  }, { signal });

  function refreshMidiDevices() {
    const inputs = midi.inputs;
    midiDeviceList.replaceChildren(
      ...inputs.length
        ? inputs.map(d => element('div', { style: { padding: '2px 0' } }, `♪ ${d.name} (${d.state})`))
        : [element('div', {}, 'No MIDI devices detected')]
    );
  }

  function handleMidiMessage(msg) {
    const normalized = midiToInput(msg);
    if (normalized && bindings.handleEvent(normalized)) return;
    if (msg.type === 'noteOn') {
      const padDef = MPK_MINI_PADS.find(p => p.note === msg.note);
      if (padDef) triggerPad(padDef.index, msg.velocity);
    }
    if (msg.type === 'cc' && msg.controller === 1) engine.setMasterVolume(msg.value);
  }

  const midiSection = stack([
    text('MIDI Controller', { kind: 'heading', level: 3 }),
    stack([midiConnectBtn, midiStatus], { direction: 'row', gap: '8px' }),
    midiDeviceList,
  ], { gap: '6px' });

  // --- Transport ---
  const bpmInput = stepper({ value: bpm, min: STUDIO_LIMITS.bpmMin, max: STUDIO_LIMITS.bpmMax, step: 1, label: 'BPM' });
  bpmInput.querySelector('input').addEventListener('change', event => { bpm = Number(event.target.value) || 120; }, { signal });

  const metroToggle = toggle('Click', { kind: 'checkbox', checked: false });
  metroToggle.querySelector('input').addEventListener('change', event => {
    engine.enableMetronome(event.target.checked);
    setStatus(event.target.checked ? 'Metronome on.' : 'Metronome off.');
  }, { signal });

  const positionDisplay = element('span', { style: { fontFamily: 'monospace', fontSize: '14px', minWidth: '60px' } }, '0:00.0');

  const recBtn = button('⏺ Rec', { style: { fontWeight: 'bold' } });
  const playBtn = button('▶ Play');
  const stopBtn = button('■ Stop');
  const resetBtn = button('⏮', { 'aria-label': 'Return to start', style: { fontSize: '14px' } });

  let recordingTimer = null;
  recBtn.addEventListener('click', async () => {
    if (engine.recording || engine.sampleRecording) {
      clearTimeout(recordingTimer);
      try {
        let buffer;
        if (engine.recording) {
          buffer = await engine.stopRecording();
        } else {
          const hits = engine.stopSampleRecording();
          engine.stopTransport();
          const dur = engine.getPosition() || hits.reduce((m, h) => Math.max(m, h.time + h.buffer.duration), 0);
          buffer = await engine.renderHitsToBuffer(hits, dur);
        }
        if (buffer) {
          const id = trackId();
          const name = `Track ${tracks.length + 1}`;
          engine.addTrack(id, buffer);
          tracks.push({ id, name, volume: 1, pan: 0, muted: false, color: trackColor(tracks.length) });
          autoAssignPad(id);
          renderAll();
          setStatus(`Recorded ${buffer.duration.toFixed(1)}s → ${name}`);
        }
      } catch (error) { setStatus(`Recording failed: ${error.message}`); }
      recBtn.textContent = '⏺ Rec'; recBtn.style.color = '';
      return;
    }
    // Start recording
    await engine.init();
    if (engine.inputConnected) {
      engine.startRecording();
    } else if (samples.length) {
      engine.startSampleRecording();
    } else {
      setStatus('Connect an audio input or load samples first.'); return;
    }
    if (!engine.transportPlaying) engine.startTransport(bpm);
    recBtn.textContent = '■ Stop Rec'; recBtn.style.color = '#e55';
    setStatus('Recording… play pads or instrument, then stop.');
    recordingTimer = setTimeout(() => { if (engine.recording || engine.sampleRecording) recBtn.click(); }, STUDIO_LIMITS.maxLoopSeconds * 1000);
  }, { signal });

  playBtn.addEventListener('click', async () => {
    await engine.init();
    engine.startTransport(bpm);
    setStatus('Playing.');
  }, { signal });

  stopBtn.addEventListener('click', () => {
    engine.stopTransport();
    setStatus('Stopped.');
  }, { signal });

  resetBtn.addEventListener('click', () => { engine.resetPosition(); }, { signal });

  const masterVol = slider({ value: 80, min: 0, max: 100, label: 'Master volume' });
  masterVol.addEventListener('input', () => engine.setMasterVolume(Number(masterVol.value) / 100), { signal });

  const bRecBtn = bindable(recBtn, bindings, { signal, label: 'Record' });
  const bPlayBtn = bindable(playBtn, bindings, { signal, label: 'Play' });
  const bStopBtn = bindable(stopBtn, bindings, { signal, label: 'Stop' });
  const bMasterVol = bindable(masterVol, bindings, { signal, label: 'Master volume' });

  const transport = stack([
    text('Transport', { kind: 'heading', level: 3 }),
    stack([field('BPM', bpmInput), metroToggle, positionDisplay], { direction: 'row', gap: '8px' }),
    stack([resetBtn, bRecBtn, bPlayBtn, bStopBtn], { direction: 'row', gap: '6px' }),
    field('Master', bMasterVol),
  ], { gap: '6px' });

  // --- Timeline ---
  function viewDuration() {
    if (!tracks.length) return 8;
    return Math.max(4, ...tracks.map(t => engine.getTrackBuffer(t.id)?.duration ?? 2));
  }

  const timelineCanvas = element('canvas', {
    width: 600, height: 200,
    style: { width: '100%', height: '200px', borderRadius: '4px', cursor: 'crosshair', background: '#111' },
    'aria-label': 'Timeline',
  });

  function timelineXToTime(x) {
    const rect = timelineCanvas.getBoundingClientRect();
    const frac = x / rect.width;
    return frac * viewDuration();
  }

  timelineCanvas.addEventListener('mousedown', event => {
    const time = timelineXToTime(event.offsetX);
    selectionRange = { start: time, end: time };
    selecting = true;
  }, { signal });

  timelineCanvas.addEventListener('mousemove', event => {
    if (!selecting) return;
    selectionRange.end = timelineXToTime(event.offsetX);
  }, { signal });

  timelineCanvas.addEventListener('mouseup', () => {
    selecting = false;
    if (selectionRange && Math.abs(selectionRange.end - selectionRange.start) < 0.05) {
      engine.setPosition(selectionRange.start);
      selectionRange = null;
    }
    renderRegionTools();
  }, { signal });

  function startTimelineAnimation() {
    cancelAnimationFrame(timelineFrame);
    (function tick() {
      if (signal.aborted) return;
      const dur = viewDuration();
      const trackData = tracks.map(t => {
        const buf = engine.getTrackBuffer(t.id);
        return { name: t.name, muted: t.muted, duration: buf?.duration ?? 1, peaks: buf ? extractWaveform(buf, Math.min(300, Math.floor(dur * 40))) : null };
      });
      drawTimeline(timelineCanvas, {
        tracks: trackData, bpm, position: engine.getPosition(),
        selection: selectionRange, viewDuration: dur,
      });
      positionDisplay.textContent = formatDuration(engine.getPosition());
      timelineFrame = requestAnimationFrame(tick);
    })();
  }

  // --- Region tools ---
  const regionBar = element('div', { style: { display: 'none', gap: '6px', alignItems: 'center', fontSize: '13px' } });

  function renderRegionTools() {
    if (!selectionRange || Math.abs(selectionRange.end - selectionRange.start) < 0.05) {
      regionBar.style.display = 'none'; return;
    }
    const s = Math.min(selectionRange.start, selectionRange.end);
    const e = Math.max(selectionRange.start, selectionRange.end);
    const dur = (e - s).toFixed(2);

    regionBar.style.display = 'flex';
    regionBar.replaceChildren(
      element('span', {}, `Selection: ${formatDuration(s)} – ${formatDuration(e)} (${dur}s)`),
      button('Loop selection', { onClick: () => loopSelection(s, e) }),
      button('Save as clip', { onClick: () => saveClip(s, e) }),
      button('Clear', { onClick: () => { selectionRange = null; renderRegionTools(); } }),
    );
  }

  function loopSelection(start, end) {
    if (!tracks.length) return;
    for (const t of tracks) {
      const buf = engine.getTrackBuffer(t.id);
      if (!buf) continue;
      const region = engine.extractRegion(buf, start % buf.duration, end % buf.duration);
      if (region) {
        const id = trackId();
        const name = `${t.name} loop`;
        engine.addTrack(id, region);
        tracks.push({ id, name, volume: t.volume, pan: t.pan, muted: false, color: trackColor(tracks.length) });
      }
    }
    selectionRange = null;
    renderAll();
    setStatus('Region looped into new tracks.');
  }

  function saveClip(start, end) {
    if (!tracks.length) return;
    const snapshots = [];
    for (const t of tracks) {
      const buf = engine.getTrackBuffer(t.id);
      if (!buf || t.muted) continue;
      const region = engine.extractRegion(buf, start % buf.duration, end % buf.duration);
      if (region) snapshots.push({ name: t.name, buffer: region, volume: t.volume, pan: t.pan });
    }
    if (!snapshots.length) { setStatus('No audio in selection.'); return; }
    const clip = createClip({ name: `Clip ${clips.length + 1}`, trackSnapshots: snapshots, bpm, duration: end - start });
    clips.push(clip);
    selectionRange = null;
    renderAll();
    setStatus(`Saved "${clip.name}" (${formatDuration(clip.duration)}).`);
  }

  const timelineSection = stack([
    text('Timeline', { kind: 'heading', level: 3 }),
    element('small', { style: { opacity: '0.5' } }, 'Click to set position. Drag to select region.'),
    timelineCanvas,
    regionBar,
  ], { gap: '4px' });

  // --- Track list ---
  const trackList = element('div', { 'aria-label': 'Tracks', style: { display: 'flex', flexDirection: 'column', gap: '4px' } });

  function renderAll() { renderTracks(); renderPads(); renderClips(); renderClipTagBar(); renderRegionTools(); renderSamples(); }

  function trackColor(index) {
    const hues = [140, 200, 50, 280, 20, 170, 320, 90];
    return `hsl(${hues[index % hues.length]}, 60%, 55%)`;
  }

  function renderTracks() {
    trackList.replaceChildren(
      ...tracks.length ? tracks.map(renderTrackRow) : [element('div', { style: { opacity: '0.5', padding: '8px' } }, 'No tracks yet. Record a loop or load a sample.')]
    );
  }

  function renderTrackRow(track, index) {
    const buffer = engine.getTrackBuffer(track.id);
    const playing = engine.isPlaying(track.id);
    const color = track.color || trackColor(index);

    const nameInput = input({ type: 'text', value: track.name, 'aria-label': 'Track name', style: { width: '90px', fontSize: '12px', background: 'transparent', border: '1px solid var(--border, #333)', borderRadius: '3px', padding: '2px 4px', color: 'inherit' } });
    nameInput.addEventListener('change', () => { track.name = nameInput.value.slice(0, 64) || `Track ${index + 1}`; }, { signal });

    const colorDot = element('span', { style: { width: '8px', height: '8px', borderRadius: '50%', background: color, display: 'inline-block', flexShrink: '0' } });

    const waveCanvas = element('canvas', { width: 160, height: 28, style: { width: '160px', height: '28px', borderRadius: '3px', background: 'var(--surface-1, #1a1a2e)', cursor: 'pointer' }, 'aria-label': `${track.name} waveform` });
    if (buffer) {
      const peaks = extractWaveform(buffer, 120);
      requestAnimationFrame(() => drawWaveform(waveCanvas, peaks, { color, playing }));
    }
    waveCanvas.addEventListener('click', () => { engine.toggleTrack(track.id); renderTracks(); }, { signal });

    const vol = slider({ value: Math.round(track.volume * 100), min: 0, max: 100, label: `Volume` });
    vol.style.width = '70px';
    vol.addEventListener('input', () => { track.volume = Number(vol.value) / 100; engine.setTrackVolume(track.id, track.volume); }, { signal });

    const pan = slider({ value: Math.round(track.pan * 50 + 50), min: 0, max: 100, label: `Pan` });
    pan.style.width = '50px';
    pan.addEventListener('input', () => { track.pan = (Number(pan.value) - 50) / 50; engine.setTrackPan(track.id, track.pan); }, { signal });

    const muteBtn = button('M', {
      'aria-label': `${track.muted ? 'Unmute' : 'Mute'} ${track.name}`, 'aria-pressed': String(track.muted),
      style: { minWidth: '26px', padding: '2px 5px', background: track.muted ? '#e55' : '', color: track.muted ? '#fff' : '', borderRadius: '3px', fontSize: '11px' },
    });
    muteBtn.addEventListener('click', () => { track.muted = !track.muted; engine.setTrackMuted(track.id, track.muted); renderTracks(); }, { signal });

    const removeBtn = button('×', { 'aria-label': `Remove ${track.name}`, style: { minWidth: '22px', padding: '2px 4px', opacity: '0.6', fontSize: '11px' } });
    removeBtn.addEventListener('click', () => {
      engine.removeTrack(track.id); tracks = tracks.filter(t => t.id !== track.id);
      for (const [pad, a] of padAssignments) { if (a.type === 'track' && a.trackId === track.id) padAssignments.delete(pad); }
      renderAll(); setStatus(`Removed ${track.name}.`);
    }, { signal });

    const duration = buffer ? formatDuration(buffer.duration) : '';

    return stack([
      stack([colorDot, nameInput, element('small', { style: { opacity: '0.4' } }, duration), waveCanvas], { direction: 'row', gap: '5px' }),
      stack([vol, pan, muteBtn, removeBtn], { direction: 'row', gap: '4px' }),
    ], { gap: '2px', style: { padding: '5px 8px', background: 'var(--surface-1, #1a1a2e)', borderRadius: '4px' } });
  }

  const trackSection = stack([
    text('Tracks', { kind: 'heading', level: 3 }),
    scrollArea([trackList], { height: '220px', label: 'Track list' }),
  ], { gap: '4px' });

  // --- Sample bank ---
  const sampleFileInput = element('input', { type: 'file', multiple: true, accept: '.wav,.mp3,.ogg,.flac,.aac,.m4a', style: { display: 'none' } });
  const sampleList = element('div', { style: { display: 'flex', flexDirection: 'column', gap: '3px' } });

  sampleFileInput.addEventListener('change', async () => {
    await engine.init();
    const files = [...sampleFileInput.files];
    for (const file of files) {
      try {
        const buffer = await engine.loadSample(file);
        const name = file.name.replace(/\.[^.]+$/, '');
        samples.push({ name, buffer });
        autoAssignSamplePad(samples.length - 1);
      } catch (error) { setStatus(`Failed to load ${file.name}: ${error.message}`); }
    }
    sampleFileInput.value = '';
    renderAll();
    setStatus(`Loaded ${files.length} sample${files.length > 1 ? 's' : ''}.`);
  }, { signal });

  function autoAssignSamplePad(sampleIndex) {
    for (let i = 0; i < STUDIO_LIMITS.maxPads; i++) {
      if (!padAssignments.has(i)) { padAssignments.set(i, { type: 'sample', index: sampleIndex }); return; }
    }
  }

  function renderSamples() {
    sampleList.replaceChildren(
      ...samples.length ? samples.map((s, i) => {
        const preview = button('▶', { 'aria-label': `Preview ${s.name}`, style: { minWidth: '24px', padding: '2px 5px', fontSize: '11px' } });
        preview.addEventListener('click', () => engine.playSampleOnce(s.buffer), { signal });
        const addTrack = button('+ Track', { style: { fontSize: '11px', padding: '2px 6px' } });
        addTrack.addEventListener('click', () => {
          const id = trackId();
          engine.addTrack(id, s.buffer);
          tracks.push({ id, name: s.name, volume: 1, pan: 0, muted: false, color: trackColor(tracks.length) });
          renderAll();
          setStatus(`Added "${s.name}" as track.`);
        }, { signal });
        return stack([
          element('span', { style: { fontSize: '12px', flex: '1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, s.name),
          element('small', { style: { opacity: '0.4' } }, formatDuration(s.buffer.duration)),
          preview, addTrack,
        ], { direction: 'row', gap: '4px' });
      }) : [element('small', { style: { opacity: '0.4' } }, 'No samples loaded.')]
    );
  }

  const sampleSection = stack([
    text('Samples', { kind: 'heading', level: 3 }),
    element('small', { style: { opacity: '0.5' } }, 'Load .wav/.mp3 from FL Studio packs or any audio. Assigned to pads automatically.'),
    button('\u{1F4C2} Load samples', { onClick: () => sampleFileInput.click() }),
    sampleFileInput,
    scrollArea([sampleList], { height: '120px', label: 'Sample bank' }),
  ], { gap: '4px' });

  // --- Pad grid ---
  const padGrid = element('div', {
    style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', maxWidth: '320px' },
    'aria-label': 'Pad grid',
  });

  function autoAssignPad(tId) {
    for (let i = 0; i < STUDIO_LIMITS.maxPads; i++) {
      if (!padAssignments.has(i)) { padAssignments.set(i, { type: 'track', trackId: tId }); renderPads(); return; }
    }
  }

  function triggerPad(index, velocity = 1) {
    const a = padAssignments.get(index);
    if (!a) {
      if (engine.recording || engine.sampleRecording) { recBtn.click(); return; }
      return;
    }
    if (a.type === 'track') { engine.toggleTrack(a.trackId); renderTracks(); }
    if (a.type === 'sample' && samples[a.index]) { engine.playSampleOnce(samples[a.index].buffer, velocity); }
    flashPad(index);
  }

  function flashPad(index) {
    activePad = index; renderPads();
    setTimeout(() => { if (activePad === index) { activePad = -1; renderPads(); } }, 120);
  }

  function renderPads() {
    padGrid.replaceChildren(
      ...Array.from({ length: STUDIO_LIMITS.maxPads }, (_, i) => {
        const a = padAssignments.get(i);
        let label = '', playing = false, assigned = false;
        if (a?.type === 'track') {
          const t = tracks.find(t => t.id === a.trackId);
          if (t) { label = t.name; playing = engine.isPlaying(a.trackId); assigned = true; }
        } else if (a?.type === 'sample' && samples[a.index]) {
          label = samples[a.index].name; assigned = true;
        }
        const lit = i === activePad || playing;
        const padBtn = button(label.length > 6 ? label.slice(0, 6) : label, {
          'aria-label': `Pad ${i + 1}${label ? `: ${label}` : ''}`,
          style: {
            width: '100%', aspectRatio: '1', fontSize: '10px', lineHeight: '1.2',
            background: lit ? 'var(--color-accent, #8bd9b2)' : assigned ? 'var(--surface-2, #252545)' : 'var(--surface-1, #1a1a2e)',
            color: lit ? '#000' : 'inherit', border: '1px solid var(--border, #333)',
            borderRadius: '4px', cursor: 'pointer', transition: 'background 0.08s',
          },
        });
        padBtn.addEventListener('click', () => triggerPad(i), { signal });
        padBtn.addEventListener('contextmenu', event => {
          event.preventDefault();
          if (padAssignments.has(i)) { padAssignments.delete(i); }
          else {
            const unassignedTracks = tracks.filter(t => ![...padAssignments.values()].some(a => a.type === 'track' && a.trackId === t.id));
            if (unassignedTracks.length) padAssignments.set(i, { type: 'track', trackId: unassignedTracks[0].id });
            else {
              const unassignedSamples = samples.map((_, idx) => idx).filter(idx => ![...padAssignments.values()].some(a => a.type === 'sample' && a.index === idx));
              if (unassignedSamples.length) padAssignments.set(i, { type: 'sample', index: unassignedSamples[0] });
            }
          }
          renderPads();
        }, { signal });
        return padBtn;
      })
    );
  }

  const padSection = stack([
    text('Pads', { kind: 'heading', level: 3 }),
    element('small', { style: { opacity: '0.5' } }, 'Click to trigger. Right-click to assign/unassign. MIDI pads 1–16 mapped.'),
    padGrid,
  ], { gap: '4px' });

  // --- Clips sidebar ---
  const clipList = element('div', { style: { display: 'flex', flexDirection: 'column', gap: '3px' } });

  let clipTagFilter = '';

  function renderClipTagBar() {
    const tags = allClipTags(clips);
    clipTagBar.replaceChildren(
      ...tags.length ? [
        element('small', { style: { opacity: '0.4', marginRight: '4px' } }, 'Filter:'),
        ...tags.map(tag => {
          const active = clipTagFilter === tag;
          const chip = button(tag, {
            style: { fontSize: '10px', padding: '1px 6px', borderRadius: '10px', border: '1px solid var(--border, #444)', background: active ? 'var(--color-accent, #8bd9b2)' : 'transparent', color: active ? '#000' : 'inherit' },
          });
          chip.addEventListener('click', () => { clipTagFilter = active ? '' : tag; renderClips(); renderClipTagBar(); }, { signal });
          return chip;
        }),
      ] : []
    );
  }

  function renderClips() {
    const visible = clipTagFilter ? clipsByTag(clips, clipTagFilter) : clips;
    clipList.replaceChildren(
      ...visible.length ? visible.map((clip) => {
        const i = clips.indexOf(clip);
        const playClip = button('▶', { 'aria-label': `Play ${clip.name}`, style: { minWidth: '24px', padding: '2px 5px', fontSize: '11px' } });
        playClip.addEventListener('click', async () => {
          await engine.init();
          engine.stopTransport();
          for (const id of engine.getTrackIds()) engine.removeTrack(id);
          tracks = [];
          for (const snap of clip.trackSnapshots) {
            const id = trackId();
            engine.addTrack(id, snap.buffer, { volume: snap.volume, pan: snap.pan });
            tracks.push({ id, name: snap.name, volume: snap.volume, pan: snap.pan, muted: false, color: trackColor(tracks.length) });
          }
          bpm = clip.bpm;
          bpmInput.querySelector('input').value = bpm;
          engine.resetPosition();
          engine.startTransport(bpm);
          renderAll();
          setStatus(`Playing clip "${clip.name}".`);
        }, { signal });

        const loadClip = button('Load', { style: { fontSize: '11px', padding: '2px 6px' } });
        loadClip.addEventListener('click', async () => {
          await engine.init();
          for (const snap of clip.trackSnapshots) {
            const id = trackId();
            engine.addTrack(id, snap.buffer, { volume: snap.volume, pan: snap.pan });
            tracks.push({ id, name: snap.name, volume: snap.volume, pan: snap.pan, muted: false, color: trackColor(tracks.length) });
          }
          renderAll();
          setStatus(`Loaded "${clip.name}" tracks.`);
        }, { signal });

        const removeClip = button('×', { 'aria-label': `Remove ${clip.name}`, style: { minWidth: '22px', padding: '2px 4px', opacity: '0.6', fontSize: '11px' } });
        removeClip.addEventListener('click', () => { clips.splice(i, 1); renderClips(); renderClipTagBar(); setStatus(`Removed "${clip.name}".`); }, { signal });

        const renameInput = input({ type: 'text', value: clip.name, 'aria-label': 'Clip name', style: { width: '80px', fontSize: '11px', background: 'transparent', border: '1px solid var(--border, #333)', borderRadius: '3px', padding: '1px 4px', color: 'inherit' } });
        renameInput.addEventListener('change', () => { clips[i] = { ...clip, name: renameInput.value.slice(0, 64) }; }, { signal });

        // Tag chips
        const tagChips = (clip.tags || []).map(tag => {
          const chip = element('span', { style: { fontSize: '10px', padding: '0 5px', borderRadius: '8px', background: 'var(--surface-2, #252545)', display: 'inline-flex', alignItems: 'center', gap: '2px' } });
          chip.append(tag);
          const rm = button('×', { 'aria-label': `Remove tag ${tag}`, style: { fontSize: '9px', padding: '0', minWidth: '12px', background: 'none', border: 'none', opacity: '0.5', cursor: 'pointer', color: 'inherit' } });
          rm.addEventListener('click', () => { clips[i] = removeClipTag(clip, tag); renderClips(); renderClipTagBar(); }, { signal });
          chip.append(rm);
          return chip;
        });

        const tagInput = input({ type: 'text', placeholder: '+ tag', 'aria-label': 'Add tag', style: { width: '50px', fontSize: '10px', background: 'transparent', border: '1px solid var(--border, #333)', borderRadius: '3px', padding: '1px 3px', color: 'inherit' } });
        tagInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && tagInput.value.trim()) {
            clips[i] = addClipTag(clip, tagInput.value);
            tagInput.value = '';
            renderClips();
            renderClipTagBar();
          }
        }, { signal });

        // Ref labels
        const refLabels = (clip.refs || []).map(ref => {
          const label = element('span', { style: { fontSize: '10px', padding: '0 4px', borderRadius: '6px', background: ref.kind === 'note' ? '#3a3a5a' : '#3a4a3a', display: 'inline-flex', alignItems: 'center', gap: '2px' } });
          label.append(element('span', { style: { opacity: '0.5' } }, ref.kind === 'note' ? '\u{1F4DD}' : '\u{1F3B5}'), ref.label || ref.id);
          const rm = button('×', { 'aria-label': `Unlink ${ref.label || ref.id}`, style: { fontSize: '9px', padding: '0', minWidth: '12px', background: 'none', border: 'none', opacity: '0.5', cursor: 'pointer', color: 'inherit' } });
          rm.addEventListener('click', () => { clips[i] = removeClipRef(clip, ref.id); renderClips(); }, { signal });
          label.append(rm);
          return label;
        });

        const rows = [
          renameInput,
          stack([element('small', { style: { opacity: '0.4' } }, formatDuration(clip.duration)), playClip, loadClip, removeClip], { direction: 'row', gap: '3px' }),
        ];
        if (tagChips.length || true) {
          rows.push(stack([...tagChips, tagInput], { direction: 'row', gap: '3px', style: { flexWrap: 'wrap', alignItems: 'center' } }));
        }
        if (refLabels.length) {
          rows.push(stack(refLabels, { direction: 'row', gap: '3px', style: { flexWrap: 'wrap' } }));
        }

        return stack(rows, { gap: '2px', style: { padding: '4px 6px', background: 'var(--surface-1, #1a1a2e)', borderRadius: '3px' } });
      }) : [element('small', { style: { opacity: '0.4' } }, clipTagFilter ? `No clips tagged "${clipTagFilter}".` : 'Select a region in the timeline and save it as a clip.')]
    );
  }

  const saveAllClipBtn = button('Save all tracks as clip', { style: { fontSize: '12px' } });
  saveAllClipBtn.addEventListener('click', () => {
    if (!tracks.length) { setStatus('No tracks to save.'); return; }
    const snapshots = [];
    const maxDur = Math.max(...tracks.map(t => engine.getTrackBuffer(t.id)?.duration ?? 0));
    for (const t of tracks) {
      const buf = engine.getTrackBuffer(t.id);
      if (buf && !t.muted) snapshots.push({ name: t.name, buffer: buf, volume: t.volume, pan: t.pan });
    }
    if (!snapshots.length) { setStatus('All tracks are muted.'); return; }
    const clip = createClip({ name: `Clip ${clips.length + 1}`, trackSnapshots: snapshots, bpm, duration: maxDur });
    clips.push(clip);
    renderClips();
    setStatus(`Saved "${clip.name}" (${formatDuration(clip.duration)}).`);
  }, { signal });

  const clipTagBar = element('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '3px', alignItems: 'center' } });

  const clipSection = stack([
    text('Clips', { kind: 'heading', level: 3 }),
    element('small', { style: { opacity: '0.5' } }, 'Build song pieces. Tag them to organize. Save what sounds good, then load and combine.'),
    saveAllClipBtn,
    clipTagBar,
    scrollArea([clipList], { height: '180px', label: 'Saved clips' }),
  ], { gap: '4px' });

  // --- Bindings ---
  const bindingsView = bindingList(bindings, { signal });
  const clearBindingsBtn = button('Clear all', { style: { fontSize: '11px', padding: '2px 8px' } });
  clearBindingsBtn.addEventListener('click', () => { bindings.clear(); setStatus('All bindings cleared.'); }, { signal });

  const bindingsSection = stack([
    text('Bindings', { kind: 'heading', level: 3 }),
    element('small', { style: { opacity: '0.5' } }, 'Click ♪ on a control, then press a key, pad or button to bind it. Works with any input device.'),
    bindingsView,
    clearBindingsBtn,
  ], { gap: '4px' });

  // Initial render
  renderAll(); refreshInputs(); startTimelineAnimation();

  const dispose = () => {
    controller.abort();
    cancelAnimationFrame(meterFrame);
    cancelAnimationFrame(timelineFrame);
    clearTimeout(recordingTimer);
    engine.dispose();
    midi.dispose();
    capture.dispose();
    bindings.dispose();
  };

  return {
    sections: {
      audio: stack([inputSection, status], { gap: '6px', style: { padding: '12px' } }),
      midi: stack([midiSection], { gap: '6px', style: { padding: '12px' } }),
      transport: stack([transport], { gap: '6px', style: { padding: '12px' } }),
      timeline: stack([timelineSection], { gap: '6px', style: { padding: '12px' } }),
      tracks: stack([trackSection], { gap: '6px', style: { padding: '12px' } }),
      samples: stack([sampleSection], { gap: '6px', style: { padding: '12px' } }),
      pads: stack([padSection], { gap: '6px', style: { padding: '12px' } }),
      clips: stack([clipSection], { gap: '6px', style: { padding: '12px' } }),
      bindings: stack([bindingsSection], { gap: '6px', style: { padding: '12px' } }),
    },
    dispose,
  };
}
