export default Object.freeze({
  id: 'game-scene-panel',
  name: 'World viewer',
  developer: 'panel-base',
  purpose: 'View and edit the game world scene with tile placement',
  inputs: ['game-source'],
  outputs: [],
  display: {preferred: 'floating'},
  tags: ['game', 'creative'],
  implementation: './tools/game/game-scene-panel.js',
});
