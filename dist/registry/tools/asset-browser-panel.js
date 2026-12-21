export default Object.freeze({
  id: 'asset-browser-panel',
  name: 'Assets',
  developer: 'panel-base',
  purpose: 'Browse, organize and manage artwork and sprite assets',
  inputs: [],
  outputs: ['asset-reference'],
  display: {preferred: 'floating'},
  tags: ['assets', 'creative', 'game', 'draw'],
  implementation: './tools/assets/asset-browser.js',
});
