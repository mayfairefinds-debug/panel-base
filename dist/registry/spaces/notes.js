export default Object.freeze({
  id: 'notes',
  name: 'Notes',
  sourceId: 'notes-studio',
  description: 'Voice-first note capture with transcription, file-explorer organization and note statistics.',
  tools: [
    'notes-capture-panel', 'notes-explorer-panel', 'notes-stats-panel',
  ],
  layout: {panels: {
    'notes-capture-panel':  {x: 15, y: 5, w: 70, h: 90, edge: null, open: true},
    'notes-explorer-panel': {x: 1, y: 5, w: 28, h: 90, edge: 'left', open: false},
    'notes-stats-panel':    {x: 72, y: 5, w: 28, h: 90, edge: 'right', open: false},
  }},
  tags: ['notes', 'voice', 'productivity'],
  order: 7,
});
