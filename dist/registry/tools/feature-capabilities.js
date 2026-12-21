export default Object.freeze({
  id: 'feature-capabilities',
  name: 'Capability Inspector',
  developer: 'panel-base',
  purpose: 'Inspect registered capabilities, operations and their schemas',
  inputs: [],
  outputs: [],
  display: {preferred: 'floating'},
  tags: ['library', 'reference', 'developer'],
  implementation: './capability-explorer.js',
});
