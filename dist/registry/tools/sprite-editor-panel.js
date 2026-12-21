export default Object.freeze({
  id: 'sprite-editor-panel',
  name: 'Sprite & animation',
  developer: 'panel-base',
  purpose: 'Edit sprite frames, animation strips and export spritesheets',
  inputs: ['asset-reference'],
  outputs: [],
  display: {preferred: 'floating'},
  tags: ['assets', 'creative', 'game', 'draw', 'animation'],
  implementation: './tools/assets/sprite-editor.js',
});
