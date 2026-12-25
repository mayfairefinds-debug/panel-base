export default Object.freeze({
  id: 'spine-list-panel',
  name: 'Work Items',
  developer: 'panel-base',
  purpose: 'Browse, search and filter spine work items with frost state-progress bars',
  inputs: ['spine-data'],
  outputs: ['selection'],
  display: { preferred: 'panel', edge: null },
  tags: ['development', 'spine', 'dashboard'],
  implementation: './tools/spine-view/spine-list.js',
});
