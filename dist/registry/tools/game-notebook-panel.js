export default Object.freeze({
  id: 'game-notebook-panel',
  name: 'Game notebook',
  developer: 'panel-base',
  purpose: 'Note-taking and documentation within a game project',
  inputs: ['game-source'],
  outputs: [],
  display: {preferred: 'flyout', edge: 'left'},
  tags: ['game', 'creative', 'notes'],
  implementation: './notes.js',
});
