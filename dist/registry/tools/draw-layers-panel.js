export default Object.freeze({
  id: 'draw-layers-panel',
  name: 'Layers',
  developer: 'panel-base',
  purpose: 'Layer stack with visibility, order and blend controls',
  inputs: [],
  outputs: [],
  display: {preferred: 'floating'},
  tags: ['draw', 'creative', 'pixel-art'],
  implementation: './tools/draw/draw-workspace.js',
});
