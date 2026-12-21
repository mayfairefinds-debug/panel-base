export default Object.freeze({
  id: 'game-flowchart-panel',
  name: 'Flowchart',
  developer: 'panel-base',
  purpose: 'Visual node-based flowchart editor for game logic',
  inputs: ['game-source'],
  outputs: [],
  display: {preferred: 'flyout', edge: 'bottom'},
  tags: ['game', 'creative', 'logic'],
  implementation: './tools/game/game-research-panels.js',
});
