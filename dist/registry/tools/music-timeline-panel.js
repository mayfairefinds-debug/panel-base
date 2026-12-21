export default Object.freeze({
  id: 'music-timeline-panel',
  name: 'Timeline',
  developer: 'panel-base',
  purpose: 'Arrange clips on a multi-track timeline',
  inputs: ['audio-stream'],
  outputs: [],
  display: {preferred: 'floating'},
  tags: ['music', 'creative'],
  implementation: './tools/music/studio.js',
});
