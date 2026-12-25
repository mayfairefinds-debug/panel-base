import { element } from '../../atoms/ui.js';
import { stack } from '../../atoms/layout.js';
import { input } from '../../atoms/inputs.js';
import { findTermRoute } from '../../core/spine-data.js';

export function createSpineSearch({ parsed, onSelect = () => {} }) {
  const root = stack([]);
  const search = input({ type: 'search', placeholder: 'Search terms and aliases…', 'aria-label': 'Term search' });
  const results = element('div', { 'aria-live': 'polite', role: 'list', style: { overflow: 'auto', flex: '1' } });
  const status = element('p', { role: 'status', style: { fontSize: '11px', color: 'var(--muted)' } }, 'Type a term to resolve it');

  function render(query) {
    if (!query.trim()) {
      results.replaceChildren();
      status.textContent = 'Type a term to resolve it';
      return;
    }
    const matches = findTermRoute(parsed, query);
    status.textContent = matches.length ? matches.length + ' match(es)' : 'No match — capture as unresolved requirement';
    results.replaceChildren(...matches.map(match => {
      const item = match.item;
      const isWork = match.kind === 'work';
      const title = isWork ? item.id + ': ' + item.name : item.aliases.join(', ');
      const detail = isWork ? item.state.full : 'Source: ' + item.source;

      const row = element('div', {
        role: 'listitem',
        tabIndex: 0,
        style: {
          padding: '6px 8px',
          borderBottom: '1px solid var(--line, #333)',
          cursor: isWork ? 'pointer' : 'default',
        },
      }, [
        element('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, [
          element('span', { style: {
            fontSize: '9px', textTransform: 'uppercase', letterSpacing: '1px',
            padding: '1px 5px', borderRadius: '3px',
            background: isWork ? 'rgba(79,195,247,0.15)' : 'rgba(255,255,255,0.08)',
            color: isWork ? '#4fc3f7' : 'var(--muted)',
          } }, match.kind),
          element('span', { style: { fontWeight: 'bold', fontSize: '12px' } }, title),
        ]),
        element('div', { style: { fontSize: '11px', color: 'var(--muted)', marginTop: '2px' } }, detail),
      ]);

      if (isWork) {
        row.addEventListener('click', () => onSelect(item));
        row.addEventListener('keydown', e => { if (e.key === 'Enter') onSelect(item); });
      }
      return row;
    }));
  }

  let timer;
  search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => render(search.value), 150);
  });

  root.append(search, status, results);

  return { section: root, dispose() { clearTimeout(timer); root.remove(); } };
}
