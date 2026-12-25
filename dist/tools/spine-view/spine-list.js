import { element } from '../../atoms/ui.js';
import { stack } from '../../atoms/layout.js';
import { input, button, select } from '../../atoms/inputs.js';
import { taskProgress } from '../../atoms/task-progress.js';

export function createSpineList({ parsed, onSelect = () => {} }) {
  let selected = '', filter = '', stateFilter = '';
  const root = stack([]);
  const search = input({ type: 'search', placeholder: 'Filter work items…', 'aria-label': 'Filter work items' });
  const stateSelect = element('select', { 'aria-label': 'Filter by state' });
  const listHost = element('div', { 'aria-label': 'Work items', role: 'list', style: { overflow: 'auto', flex: '1' } });
  const status = element('p', { role: 'status', style: { fontSize: '11px', color: 'var(--muted)' } });

  const states = ['', ...new Set(parsed.workItems.map(w => w.state.base))];
  stateSelect.replaceChildren(...states.map(s =>
    element('option', { value: s }, s || 'All states')
  ));

  function visible() {
    const q = filter.toLowerCase();
    return parsed.workItems.filter(item => {
      if (stateFilter && item.state.base !== stateFilter) return false;
      if (!q) return true;
      return item.id.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.aliases.some(a => a.toLowerCase().includes(q));
    });
  }

  function render() {
    const items = visible();
    status.textContent = items.length + ' / ' + parsed.workItems.length + ' work items';
    listHost.replaceChildren(...items.map(item => {
      const bar = taskProgress({
        label: item.id + ': ' + item.name,
        progress: item.progress,
        state: item.progress >= 100 ? 'done' : 'active',
        stepCurrent: item.progress,
        stepTotal: 100,
      });
      bar.update({
        label: item.id + ': ' + item.name,
        progress: item.progress,
        state: item.progress >= 100 ? 'done' : 'active',
        stepCurrent: item.progress,
        stepTotal: 100,
      });
      const row = element('div', {
        role: 'listitem',
        tabIndex: 0,
        'aria-selected': String(selected === item.id),
        'data-spine-item': item.id,
        style: {
          cursor: 'pointer',
          padding: '4px 6px',
          borderRadius: '4px',
          border: selected === item.id ? '1px solid var(--accent, #4fc3f7)' : '1px solid transparent',
          marginBottom: '4px',
        },
      }, [
        bar,
        element('div', { style: { fontSize: '10px', color: 'var(--muted)', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
          item.gate.slice(0, 120) || 'No gate'),
      ]);
      row.addEventListener('click', () => { selected = item.id; onSelect(item); render(); });
      row.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selected = item.id; onSelect(item); render(); } });
      return row;
    }));
  }

  search.addEventListener('input', () => { filter = search.value; render(); });
  stateSelect.addEventListener('change', () => { stateFilter = stateSelect.value; render(); });

  const controls = element('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, [search, stateSelect]);
  root.append(controls, status, listHost);
  render();

  return { section: root, select(id) { selected = id; render(); }, dispose() { root.remove(); } };
}
