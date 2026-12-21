export default Object.freeze({
  id: 'game-bank-panel',
  name: 'Tile bank',
  developer: 'panel-base',
  purpose: 'Browse and select tile assets for game scene composition',
  inputs: ['game-source'],
  outputs: [],
  display: {preferred: 'floating'},
  tags: ['game', 'creative', 'assets'],
  implementation: './tools/game/game-bank-panel.js',
});
