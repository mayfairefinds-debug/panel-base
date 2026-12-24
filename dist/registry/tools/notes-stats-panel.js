export default Object.freeze({
  id: 'notes-stats-panel',
  name: 'Stats',
  developer: 'panel-base',
  purpose: 'Note-taking analytics: activity streaks, capture breakdown, interests, hourly patterns',
  inputs: [],
  outputs: [],
  display: {preferred: 'flyout', edge: 'right'},
  tags: ['notes', 'statistics', 'analytics', 'dashboard'],
  implementation: './tools/notes/stats.js',
});
