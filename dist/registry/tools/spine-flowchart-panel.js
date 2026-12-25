export default Object.freeze({
  id: 'spine-flowchart-panel',
  name: 'Relationships',
  developer: 'panel-base',
  purpose: 'Work items as graph nodes with shared-contract relationship edges',
  inputs: ['spine-data'],
  outputs: [],
  display: { preferred: 'panel', edge: 'bottom' },
  tags: ['development', 'spine', 'dashboard', 'flowchart'],
  implementation: './tools/spine-view/spine-flowchart.js',
});
