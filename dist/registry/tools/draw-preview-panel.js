export default Object.freeze({
  id: 'draw-preview-panel',
  name: 'Preview',
  developer: 'panel-base',
  purpose: 'Live scaled preview of the current artwork',
  inputs: ['artwork'],
  outputs: [],
  display: {preferred: 'floating'},
  tags: ['draw', 'creative', 'pixel-art', 'preview'],
  implementation: './tools/draw/draw-workspace.js',
});
