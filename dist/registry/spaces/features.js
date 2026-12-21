export default Object.freeze({
  id: 'features',
  name: 'Features',
  sourceId: 'local-features',
  description: 'Mount and test trusted in-process features.',
  tools: ['feature-host'],
  layout: {panels: {
    'feature-host': {x: 30, y: 15, w: 40, h: 65, edge: null, open: true},
  }},
  tags: ['features', 'developer'],
  order: 2,
});
