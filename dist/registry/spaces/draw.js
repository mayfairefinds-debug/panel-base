export default Object.freeze({
  id: 'draw',
  name: 'Draw',
  sourceId: 'draw-studio',
  description: 'Pixel art and sprite creation with layers, animation and asset management.',
  tools: [
    'draw-canvas-panel', 'draw-tools-panel', 'draw-color-panel',
    'draw-layers-panel', 'draw-animation-panel', 'draw-preview-panel',
    'draw-assets-panel', 'draw-canvases-panel', 'draw-selection-panel',
  ],
  layout: {panels: {
    'draw-tools-panel':     {x: 1, y: 7, w: 13, h: 34, edge: null, open: true},
    'draw-canvases-panel':  {x: 1, y: 43, w: 13, h: 25, edge: null, open: true},
    'draw-selection-panel': {x: 1, y: 70, w: 13, h: 22, edge: null, open: true},
    'draw-canvas-panel':    {x: 15, y: 7, w: 44, h: 82, edge: null, open: true},
    'draw-color-panel':     {x: 60, y: 7, w: 19, h: 48, edge: null, open: true},
    'draw-layers-panel':    {x: 60, y: 57, w: 19, h: 35, edge: null, open: true},
    'draw-preview-panel':   {x: 80, y: 7, w: 19, h: 48, edge: null, open: true},
    'draw-assets-panel':    {x: 80, y: 57, w: 19, h: 35, edge: null, open: true},
    'draw-animation-panel': {x: 15, y: 90, w: 44, h: 22, edge: 'bottom', open: false},
  }},
  tags: ['creative', 'pixel-art', 'drawing'],
  order: 5,
});
