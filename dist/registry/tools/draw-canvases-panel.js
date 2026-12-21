export default Object.freeze({
  id: 'draw-canvases-panel',
  name: 'Canvases',
  developer: 'panel-base',
  purpose: 'Manage multiple open canvases and switch between them',
  inputs: [],
  outputs: [],
  display: {preferred: 'floating'},
  tags: ['draw', 'creative', 'pixel-art'],
  implementation: './tools/draw/draw-workspace.js',
});
