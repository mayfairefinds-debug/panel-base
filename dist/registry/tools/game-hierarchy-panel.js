export default Object.freeze({
  id: 'game-hierarchy-panel',
  name: 'Project hierarchy',
  developer: 'panel-base',
  purpose: 'Navigate the game project tree of modules, scenes and objects',
  inputs: ['game-source'],
  outputs: [],
  display: {preferred: 'floating'},
  tags: ['game', 'creative'],
  implementation: './tools/game/game-hierarchy-panel.js',
});
