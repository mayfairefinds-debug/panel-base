export default Object.freeze({
  id: 'music-clips-panel',
  name: 'Clips',
  developer: 'panel-base',
  purpose: 'Create, tag and organize audio clips',
  inputs: [],
  outputs: [],
  display: {preferred: 'flyout', edge: 'right'},
  tags: ['music', 'creative'],
  implementation: './tools/music/studio.js',
});
