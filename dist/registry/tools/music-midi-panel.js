export default Object.freeze({
  id: 'music-midi-panel',
  name: 'MIDI controller',
  developer: 'panel-base',
  purpose: 'Connect and monitor MIDI input devices',
  inputs: [],
  outputs: ['midi-stream'],
  display: {preferred: 'floating'},
  tags: ['music', 'midi', 'creative'],
  implementation: './tools/music/studio.js',
});
