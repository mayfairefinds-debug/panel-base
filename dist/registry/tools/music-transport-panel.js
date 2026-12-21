export default Object.freeze({
  id: 'music-transport-panel',
  name: 'Transport',
  developer: 'panel-base',
  purpose: 'Playback controls, tempo and time signature',
  inputs: [],
  outputs: [],
  display: {preferred: 'floating'},
  tags: ['music', 'creative'],
  implementation: './tools/music/studio.js',
});
