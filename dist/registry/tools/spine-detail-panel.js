export default Object.freeze({
  id: 'spine-detail-panel',
  name: 'Item Detail',
  developer: 'panel-base',
  purpose: 'Selected work item record with owning contracts, related items and branch info',
  inputs: ['spine-data', 'selection'],
  outputs: [],
  display: { preferred: 'panel', edge: null },
  tags: ['development', 'spine', 'dashboard'],
  implementation: './tools/spine-view/spine-detail.js',
});
