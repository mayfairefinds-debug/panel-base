export default Object.freeze({
  id: 'game-project-panel',
  name: 'Game project',
  developer: 'panel-base',
  purpose: 'Create and manage game projects, metadata and file structure',
  inputs: [],
  outputs: ['game-source'],
  display: {preferred: 'floating'},
  tags: ['game', 'creative'],
  implementation: './tools/game/game-project-panel.js',
});
