import { element } from '../atoms/ui.js';
import { stack } from '../atoms/layout.js';
import { taskProgress } from '../atoms/task-progress.js';

/**
 * Task queue component — fractal expanding progress bars.
 * The bar IS the item. Click to expand children. Completed tasks drop to a bin.
 * Caller owns data; .add(), .update(), .remove(), .clear() push state.
 */
export function createTaskQueue({ onSelect, flyoutTab } = {}) {
  const tasks = new Map();
  const activeList = element('div', { 'data-tq': 'active-list' });
  const binList = element('div', { 'data-tq': 'bin-list' });
  const binToggle = element('button', {
    type: 'button',
    'data-tq': 'bin-toggle',
    'aria-expanded': 'false',
  }, 'Completed');
  const binCount = element('span', { 'data-tq': 'bin-count' }, '0');
  binToggle.prepend(binCount);
  const binWrap = element('div', { 'data-tq': 'bin' }, [binToggle, binList]);
  binList.hidden = true;

  binToggle.addEventListener('click', () => {
    const open = binList.hidden;
    binList.hidden = !open;
    binToggle.setAttribute('aria-expanded', String(open));
  });

  const root = element('div', {
    'data-tq': 'queue',
    role: 'region',
    'aria-label': 'Task queue',
  }, [activeList, binWrap]);

  let disposed = false;

  function createEntry(task, depth = 0) {
    const bar = taskProgress({
      label: task.label,
      stepCurrent: task.stepCurrent || 0,
      stepTotal: task.stepTotal || 0,
      elapsed: task.elapsed || 0,
      progress: task.progress || 0,
      state: task.state || 'pending',
    });

    const childContainer = element('div', { 'data-tq': 'children', hidden: true });
    const wrap = element('div', {
      'data-tq': 'entry',
      'data-tq-depth': String(depth),
      'data-tq-id': task.id,
      'data-tq-state': task.state || 'pending',
    }, [bar, childContainer]);

    if (depth === 0) {
      wrap.classList.add('tq-slide-in');
      wrap.addEventListener('animationend', () => wrap.classList.remove('tq-slide-in'), { once: true });
    }

    bar.addEventListener('click', () => {
      if (entry.children.size === 0) return;
      const expanded = !childContainer.hidden;
      childContainer.hidden = expanded;
      wrap.dataset.tqExpanded = String(!expanded);
      if (onSelect) onSelect(task.id);
    });
    bar.style.cursor = 'pointer';

    const entry = {
      id: task.id,
      bar,
      wrap,
      childContainer,
      children: new Map(),
      depth,
      state: task.state || 'pending',
    };
    return entry;
  }

  function computeAggregateProgress(id) {
    const entry = tasks.get(id);
    if (!entry || entry.children.size === 0) return;
    let total = 0, weighted = 0;
    for (const child of entry.children.values()) {
      total++;
      const childEntry = tasks.get(child.id);
      if (childEntry) {
        if (childEntry.state === 'done') weighted += 100;
        else weighted += (childEntry.currentProgress || 0);
      }
    }
    if (total > 0) {
      const pct = Math.round(weighted / total);
      entry.bar.update({ progress: pct, stepCurrent: Math.round(weighted / 100 * total), stepTotal: total });
      entry.currentProgress = pct;
    }
  }

  function moveToCompleted(entry) {
    entry.wrap.dataset.tqState = 'done';
    entry.wrap.classList.add('tq-complete-out');
    entry.wrap.addEventListener('animationend', () => {
      entry.wrap.classList.remove('tq-complete-out');
      entry.wrap.classList.add('tq-complete-in');
      binList.prepend(entry.wrap);
      entry.wrap.addEventListener('animationend', () => {
        entry.wrap.classList.remove('tq-complete-in');
      }, { once: true });
      updateBinCount();
    }, { once: true });
  }

  function updateBinCount() {
    let count = 0;
    for (const entry of tasks.values()) {
      if (entry.state === 'done' && entry.depth === 0) count++;
    }
    binCount.textContent = String(count);
    binWrap.hidden = count === 0;
  }

  function updateFlyoutTab() {
    if (!flyoutTab) return;
    let total = 0, done = 0, weightedProgress = 0;
    for (const entry of tasks.values()) {
      if (entry.depth > 0) continue;
      total++;
      if (entry.state === 'done') { done++; weightedProgress += 100; }
      else weightedProgress += (entry.currentProgress || 0);
    }
    const pct = total > 0 ? Math.round(weightedProgress / total) : 0;
    const allDone = total > 0 && done === total;
    flyoutTab.style.setProperty('--tq-tab-progress', pct + '%');
    flyoutTab.dataset.tqDone = String(allDone);
  }

  const api = {
    node: root,

    add(task) {
      if (disposed || tasks.has(task.id)) return;
      const parentId = task.parent || null;
      const parentEntry = parentId ? tasks.get(parentId) : null;
      const depth = parentEntry ? parentEntry.depth + 1 : 0;
      const entry = createEntry(task, depth);
      entry.parentId = parentId;
      entry.currentProgress = task.progress || 0;
      tasks.set(task.id, entry);

      if (parentEntry) {
        parentEntry.children.set(task.id, entry);
        parentEntry.childContainer.append(entry.wrap);
        computeAggregateProgress(parentId);
      } else {
        activeList.append(entry.wrap);
      }
      updateFlyoutTab();
    },

    update(id, values) {
      if (disposed) return;
      const entry = tasks.get(id);
      if (!entry) return;

      if (values.state !== undefined) entry.state = values.state;
      if (values.progress !== undefined) entry.currentProgress = values.progress;
      entry.bar.update(values);
      entry.wrap.dataset.tqState = entry.state;

      if (entry.parentId) computeAggregateProgress(entry.parentId);

      if (values.state === 'done' && entry.depth === 0) {
        moveToCompleted(entry);
      }
      updateFlyoutTab();
    },

    remove(id) {
      if (disposed) return;
      const entry = tasks.get(id);
      if (!entry) return;
      for (const child of entry.children.values()) api.remove(child.id);
      if (entry.parentId) {
        const parent = tasks.get(entry.parentId);
        if (parent) {
          parent.children.delete(id);
          computeAggregateProgress(entry.parentId);
        }
      }
      entry.bar.dispose();
      entry.wrap.remove();
      tasks.delete(id);
      updateBinCount();
      updateFlyoutTab();
    },

    clear() {
      if (disposed) return;
      for (const entry of tasks.values()) entry.bar.dispose();
      tasks.clear();
      activeList.replaceChildren();
      binList.replaceChildren();
      updateBinCount();
      updateFlyoutTab();
    },

    get size() { return tasks.size; },

    dispose() {
      if (disposed) return;
      disposed = true;
      for (const entry of tasks.values()) entry.bar.dispose();
      tasks.clear();
    },
  };

  updateBinCount();
  return api;
}

export function flyoutTabIndicator() {
  const fill = element('span', { 'data-tq': 'tab-fill' });
  const tab = element('span', {
    'data-tq': 'tab-indicator',
    'aria-label': 'Queue progress',
  }, [fill]);
  return tab;
}
