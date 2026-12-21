export default Object.freeze({
  id: 'music-audio-panel',
  name: 'Audio input',
  developer: 'panel-base',
  purpose: 'Device selection, connection and input level monitoring',
  inputs: [],
  outputs: ['audio-stream'],
  display: {preferred: 'floating'},
  tags: ['music', 'audio', 'creative'],
  implementation: './tools/music/studio.js',
});
