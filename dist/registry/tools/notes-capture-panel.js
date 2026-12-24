export default Object.freeze({
  id: 'notes-capture-panel',
  name: 'Capture',
  developer: 'panel-base',
  purpose: 'Voice recording, typing, ink and camera capture with transcription',
  inputs: [],
  outputs: [],
  display: {preferred: 'panel', edge: null},
  tags: ['notes', 'voice', 'capture', 'transcription'],
  implementation: './tools/notes/notes-studio.js',
});
