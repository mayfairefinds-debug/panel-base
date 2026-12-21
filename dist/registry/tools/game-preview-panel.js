export default Object.freeze({
  id: 'game-preview-panel',
  name: 'Design preview',
  developer: 'panel-base',
  purpose: 'Live preview of the game scene with snapshot export',
  inputs: ['game-source'],
  outputs: [],
  display: {preferred: 'flyout', edge: 'bottom'},
  tags: ['game', 'creative', 'preview'],
  implementation: './tools/game/game-preview-panel.js',
});
