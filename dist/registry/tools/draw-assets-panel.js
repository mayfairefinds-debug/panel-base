export default Object.freeze({
  id: 'draw-assets-panel',
  name: 'Assets',
  developer: 'panel-base',
  purpose: 'Artwork folder browser for the current project',
  inputs: [],
  outputs: ['asset-reference'],
  display: {preferred: 'floating'},
  tags: ['draw', 'creative', 'pixel-art', 'assets'],
  implementation: './tools/draw/draw-workspace.js',
});
