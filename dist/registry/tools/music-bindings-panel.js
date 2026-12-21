export default Object.freeze({
  id: 'music-bindings-panel',
  name: 'Bindings',
  developer: 'panel-base',
  purpose: 'Map MIDI controls and keyboard shortcuts to actions',
  inputs: ['midi-stream'],
  outputs: [],
  display: {preferred: 'flyout', edge: 'right'},
  tags: ['music', 'midi', 'creative'],
  implementation: './tools/music/studio.js',
});
