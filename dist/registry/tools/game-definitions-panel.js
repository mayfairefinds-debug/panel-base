export default Object.freeze({
  id: 'game-definitions-panel',
  name: 'Game definitions',
  developer: 'panel-base',
  purpose: 'Author and manage game vocabulary, fields and form schemas',
  inputs: ['game-source'],
  outputs: [],
  display: {preferred: 'flyout', edge: 'left'},
  tags: ['game', 'creative'],
  implementation: './tools/game/game-definitions-panel.js',
});
