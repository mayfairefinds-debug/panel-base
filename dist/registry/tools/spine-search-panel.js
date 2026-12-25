export default Object.freeze({
  id: 'spine-search-panel',
  name: 'Term Search',
  developer: 'panel-base',
  purpose: 'Resolve terms and aliases to owning work items — visual spine:find',
  inputs: ['spine-data'],
  outputs: ['selection'],
  display: { preferred: 'flyout', edge: 'right' },
  tags: ['development', 'spine', 'dashboard', 'search'],
  implementation: './tools/spine-view/spine-search.js',
});
