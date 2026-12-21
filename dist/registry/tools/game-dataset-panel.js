export default Object.freeze({
  id: 'game-dataset-panel',
  name: 'Dataset Explorer',
  developer: 'panel-base',
  purpose: 'Explore and query structured game data tables',
  inputs: ['game-source'],
  outputs: [],
  display: {preferred: 'flyout', edge: 'left'},
  tags: ['game', 'creative', 'data'],
  implementation: './tools/game/game-research-panels.js',
});
