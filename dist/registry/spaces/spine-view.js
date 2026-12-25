export default Object.freeze({
  id: 'spine-view',
  name: 'Spine View',
  sourceId: 'spine-data',
  description: 'Development dashboard for navigating spine work items, state progress, relationships and term routing.',
  tools: [
    'spine-list-panel', 'spine-detail-panel', 'spine-flowchart-panel', 'spine-search-panel', 'dictionary-panel',
  ],
  layout: {panels: {
    'spine-list-panel':      {x: 1, y: 5, w: 55, h: 50, edge: null, open: true},
    'spine-detail-panel':    {x: 58, y: 5, w: 40, h: 50, edge: null, open: true},
    'spine-flowchart-panel': {x: 1, y: 57, w: 97, h: 40, edge: null, open: true},
    'spine-search-panel':    {x: 72, y: 5, w: 28, h: 90, edge: 'right', open: false},
    'dictionary-panel':      {x: 0, y: 5, w: 28, h: 90, edge: 'left', open: false},
  }},
  tags: ['development', 'spine', 'dashboard'],
  order: 8,
});
