import { element } from '../atoms/ui.js';
import { stack } from '../atoms/layout.js';
import { createTaskQueue, flyoutTabIndicator } from '../components/task-queue.js';

const STORAGE_KEY = 'panel-base-task-queue';

/**
 * Task queue panel tool.
 * Creates the queue component, wires a data adapter for external callers
 * (agents, workflows, host scripts), and persists tasks across reload.
 */
export function createTaskQueueTool() {
  const tabIndicator = flyoutTabIndicator();
  const queue = createTaskQueue({ flyoutTab: tabIndicator });
  let disposed = false;
  const listeners = new Set();

  // --- Persistence ---
  function persist() {
    if (disposed) return;
    try {
      const snapshot = [];
      for (const [id, entry] of taskMap) {
        snapshot.push({ id, label: entry.label, parent: entry.parent || null, state: entry.state, progress: entry.progress, stepCurrent: entry.stepCurrent || 0, stepTotal: entry.stepTotal || 0, elapsed: entry.elapsed || 0 });
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch { /* storage full or unavailable */ }
  }

  function restore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const snapshot = JSON.parse(raw);
      if (!Array.isArray(snapshot)) return;
      const parents = snapshot.filter(t => !t.parent);
      const children = snapshot.filter(t => t.parent);
      for (const task of parents) addTask(task, true);
      for (const task of children) addTask(task, true);
    } catch { /* corrupt or missing */ }
  }

  // --- Internal task tracking ---
  const taskMap = new Map();

  function addTask(task, skipPersist = false) {
    if (disposed || !task.id || taskMap.has(task.id)) return;
    taskMap.set(task.id, { ...task });
    queue.add(task);
    emit('add', task);
    if (!skipPersist) persist();
  }

  function updateTask(id, values, skipPersist = false) {
    if (disposed) return;
    const existing = taskMap.get(id);
    if (!existing) return;
    Object.assign(existing, values);
    queue.update(id, values);
    emit('update', { id, ...values });
    if (!skipPersist) persist();
  }

  function removeTask(id) {
    if (disposed) return;
    const existing = taskMap.get(id);
    if (!existing) return;
    // remove children first
    for (const [childId, child] of taskMap) {
      if (child.parent === id) removeTask(childId);
    }
    taskMap.delete(id);
    queue.remove(id);
    emit('remove', { id });
    persist();
  }

  function clearTasks() {
    if (disposed) return;
    taskMap.clear();
    queue.clear();
    emit('clear', {});
    persist();
  }

  // --- Event system for external listeners ---
  function emit(type, detail) {
    for (const fn of listeners) {
      try { fn({ type, detail }); } catch { /* listener error */ }
    }
  }

  // --- Public data adapter ---
  const adapter = {
    add: addTask,
    update: updateTask,
    remove: removeTask,
    clear: clearTasks,
    list: () => [...taskMap.values()],
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };

  // --- Build panel content ---
  const header = element('div', { 'data-tq': 'panel-header' }, [
    element('span', { style: { color: 'rgba(79,195,247,0.5)', fontSize: '10px', letterSpacing: '1.5px', textTransform: 'uppercase' } }, 'progress'),
    tabIndicator,
  ]);

  const clearButton = element('button', {
    type: 'button',
    'data-atom': 'button',
    'data-variant': 'quiet',
    style: { fontSize: '10px', padding: '2px 8px', alignSelf: 'flex-end' },
  }, 'Clear all');
  clearButton.addEventListener('click', clearTasks);

  const content = stack([header, queue.node, clearButton], { gap: '8px', style: { padding: '8px' } });

  // Restore persisted tasks
  restore();

  return {
    node: content,
    adapter,
    tabIndicator,
    dispose() {
      if (disposed) return;
      disposed = true;
      listeners.clear();
      queue.dispose();
    },
  };
}
