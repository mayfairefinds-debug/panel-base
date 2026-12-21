export default Object.freeze({
  id: 'game-inspector-panel',
  name: 'Game properties',
  developer: 'panel-base',
  purpose: 'Inspect and edit properties of selected game objects',
  inputs: ['game-source'],
  outputs: [],
  display: {preferred: 'flyout', edge: 'right'},
  tags: ['game', 'creative'],
  implementation: './tools/game/game-inspector-panel.js',
});
