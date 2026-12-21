/** Web MIDI API adapter. Explicit permission; no silent device access. */
export class MidiAccess {
  #access = null; #listeners = new Set(); #stateListeners = new Set(); #disposed = false;
  get available() { return Boolean(navigator.requestMIDIAccess); }
  get connected() { return this.#access !== null; }

  get inputs() {
    if (!this.#access) return [];
    return [...this.#access.inputs.values()].map(port => Object.freeze({
      id: port.id, name: port.name || 'Unknown MIDI device',
      manufacturer: port.manufacturer || '', state: port.state, connection: port.connection,
    }));
  }

  get outputs() {
    if (!this.#access) return [];
    return [...this.#access.outputs.values()].map(port => Object.freeze({
      id: port.id, name: port.name || 'Unknown MIDI device',
      manufacturer: port.manufacturer || '', state: port.state, connection: port.connection,
    }));
  }

  async requestAccess() {
    if (this.#disposed) throw new Error('MIDI access has been disposed');
    if (!navigator.requestMIDIAccess) throw new Error('Web MIDI is not available. Use HTTPS or localhost in a supported browser.');
    this.#access = await navigator.requestMIDIAccess({ sysex: false });
    this.#access.addEventListener('statechange', event => {
      this.#rebindInputs();
      for (const fn of this.#stateListeners) fn(event.port);
    });
    this.#rebindInputs();
    return this;
  }

  #rebindInputs() {
    if (!this.#access) return;
    for (const input of this.#access.inputs.values()) {
      input.onmidimessage = this.#handleMessage;
    }
  }

  #handleMessage = (event) => {
    const [status, data1 = 0, data2 = 0] = event.data;
    const channel = status & 0x0F, type = status & 0xF0;
    const parsed = { raw: event.data, channel, timestamp: event.timeStamp, source: event.target?.id };
    if (type === 0x90 && data2 > 0) Object.assign(parsed, { type: 'noteOn', note: data1, velocity: data2 / 127 });
    else if (type === 0x80 || (type === 0x90 && data2 === 0)) Object.assign(parsed, { type: 'noteOff', note: data1, velocity: 0 });
    else if (type === 0xB0) Object.assign(parsed, { type: 'cc', controller: data1, value: data2 / 127 });
    else if (type === 0xE0) Object.assign(parsed, { type: 'pitchBend', value: ((data2 << 7) | data1) / 8192 - 1 });
    else parsed.type = 'other';
    for (const fn of this.#listeners) fn(Object.freeze(parsed));
  };

  onMessage(listener) { this.#listeners.add(listener); return () => this.#listeners.delete(listener); }
  onStateChange(listener) { this.#stateListeners.add(listener); return () => this.#stateListeners.delete(listener); }

  dispose() {
    this.#disposed = true;
    if (this.#access) {
      for (const input of this.#access.inputs.values()) input.onmidimessage = null;
    }
    this.#listeners.clear();
    this.#stateListeners.clear();
    this.#access = null;
  }
}

/** Standard Akai MPK Mini pad note mappings (Bank A default). */
export const MPK_MINI_PADS = Object.freeze(
  Array.from({ length: 16 }, (_, i) => Object.freeze({ index: i, note: 36 + i, label: `Pad ${i + 1}` }))
);

export function noteLabel(note) {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  return `${names[note % 12]}${Math.floor(note / 12) - 1}`;
}
