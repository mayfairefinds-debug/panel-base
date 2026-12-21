export default Object.freeze({
  id: 'feature-host',
  name: 'Feature Host',
  developer: 'panel-base',
  purpose: 'Mount and manage trusted in-process feature instances',
  inputs: [],
  outputs: [],
  display: {preferred: 'floating'},
  tags: ['features', 'developer'],
  implementation: './feature-workspace.js',
});
