export default Object.freeze({
  id: 'notes-explorer-panel',
  name: 'Explorer',
  developer: 'panel-base',
  purpose: 'Browse, search and organize notebooks by context tags and folders',
  inputs: [],
  outputs: [],
  display: {preferred: 'flyout', edge: 'left'},
  tags: ['notes', 'explorer', 'organization', 'search'],
  implementation: './tools/notes/explorer.js',
});
