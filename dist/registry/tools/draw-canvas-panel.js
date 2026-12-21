export default Object.freeze({
  id: 'draw-canvas-panel',
  name: 'Canvas',
  developer: 'panel-base',
  purpose: 'Pixel art canvas with drawing surface and zoom controls',
  inputs: [],
  outputs: ['artwork'],
  display: {preferred: 'floating'},
  tags: ['draw', 'creative', 'pixel-art'],
  implementation: './tools/draw/draw-workspace.js',
});
