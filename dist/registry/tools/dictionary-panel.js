export default Object.freeze({
  id: 'dictionary-panel',
  name: 'Project Dictionary',
  developer: 'panel-base',
  purpose: 'Browse project terms, their mapped tools and capabilities — human-readable view of the term-to-capability bridge',
  inputs: ['dictionary-data'],
  outputs: [],
  display: { preferred: 'flyout', edge: 'left' },
  tags: ['development', 'spine', 'dictionary', 'reference'],
  implementation: './tools/spine-view/dictionary-panel.js',
});
