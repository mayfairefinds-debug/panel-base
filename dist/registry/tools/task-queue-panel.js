export default Object.freeze({
  id: 'task-queue-panel',
  name: 'Task Queue',
  developer: 'panel-base',
  purpose: 'Live task and agent progress monitor with fractal expanding bars',
  inputs: [],
  outputs: [],
  display: {preferred: 'flyout', edge: 'right'},
  tags: ['progress', 'queue', 'agent', 'workflow', 'monitoring'],
  implementation: './components/task-queue.js',
});
