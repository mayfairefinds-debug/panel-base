export default Object.freeze({
  id: 'draw-tools-panel',
  name: 'Tools',
  developer: 'panel-base',
  purpose: 'Brush, eraser, fill, shape and selection tool palette',
  inputs: [],
  outputs: [],
  display: {preferred: 'floating'},
  tags: ['draw', 'creative', 'pixel-art'],
  implementation: './tools/draw/draw-tools.js',
});
