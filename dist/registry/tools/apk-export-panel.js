export default Object.freeze({
  id: 'apk-export-panel',
  name: 'Export',
  developer: 'panel-base',
  purpose: 'Export the current Space as an APK',
  inputs: [],
  outputs: [],
  display: { preferred: 'flyout', edge: 'right' },
  tags: ['apk', 'export', 'packaging', 'android'],
  implementation: './tools/apk-export-tool.js',
});
