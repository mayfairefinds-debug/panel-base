export default Object.freeze({
  id: 'library',
  name: 'Library',
  sourceId: 'kit-catalog',
  description: 'Browse the atom library and inspect capabilities.',
  tools: ['feature-library', 'feature-capabilities'],
  layout: {panels: {
    'feature-library':      {x: 5, y: 7, w: 56, h: 85, edge: null, open: true},
    'feature-capabilities': {x: 32, y: 12, w: 36, h: 55, edge: null, open: true},
  }},
  tags: ['library', 'reference'],
  order: 1,
});
