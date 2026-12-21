export default Object.freeze({
  id: 'music',
  name: 'Music',
  sourceId: 'music-studio',
  description: 'Audio recording, mixing, MIDI control and clip management.',
  tools: [
    'music-audio-panel', 'music-midi-panel', 'music-transport-panel',
    'music-timeline-panel', 'music-tracks-panel', 'music-samples-panel',
    'music-pads-panel', 'music-clips-panel', 'music-bindings-panel',
  ],
  layout: {panels: {
    'music-audio-panel':     {x: 4, y: 7, w: 28, h: 32, edge: null, open: true},
    'music-midi-panel':      {x: 4, y: 41, w: 28, h: 28, edge: null, open: true},
    'music-transport-panel': {x: 31, y: 7, w: 30, h: 34, edge: null, open: true},
    'music-timeline-panel':  {x: 31, y: 43, w: 46, h: 38, edge: null, open: true},
    'music-tracks-panel':    {x: 1, y: 72, w: 28, h: 40, edge: 'left', open: false},
    'music-samples-panel':   {x: 31, y: 83, w: 24, h: 36, edge: null, open: true},
    'music-pads-panel':      {x: 56, y: 83, w: 20, h: 36, edge: null, open: true},
    'music-clips-panel':     {x: 63, y: 7, w: 26, h: 48, edge: 'right', open: false},
    'music-bindings-panel':  {x: 63, y: 57, w: 26, h: 36, edge: 'right', open: false},
  }},
  tags: ['creative', 'music', 'audio'],
  order: 4,
});
