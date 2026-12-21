export default Object.freeze({
  id: 'draw-animation-panel',
  name: 'Animation',
  developer: 'panel-base',
  purpose: 'Frame-by-frame animation strip with onion skinning',
  inputs: ['artwork'],
  outputs: [],
  display: {preferred: 'flyout', edge: 'bottom'},
  tags: ['draw', 'creative', 'pixel-art', 'animation'],
  implementation: './tools/draw/draw-workspace.js',
});
