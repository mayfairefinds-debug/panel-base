export default Object.freeze({
  id: 'music-tracks-panel',
  name: 'Tracks',
  developer: 'panel-base',
  purpose: 'Manage audio tracks with volume, pan and routing',
  inputs: [],
  outputs: [],
  display: {preferred: 'flyout', edge: 'left'},
  tags: ['music', 'creative'],
  implementation: './tools/music/studio.js',
});
