import { element } from '../../atoms/ui.js';
import { stack } from '../../atoms/layout.js';
import { input } from '../../atoms/inputs.js';

export function createDictionaryPanel(terms) {
  const root = stack([]);
  const search = input({ type: 'search', placeholder: 'Search terms…', 'aria-label': 'Search dictionary' });
  const status = element('p', { role: 'status', style: { fontSize: '11px', color: 'var(--muted)' } });
  const listHost = element('div', { 'aria-label': 'Dictionary terms', role: 'list', style: { overflow: 'auto', flex: '1' } });

  const entries = Object.entries(terms).map(([term, def]) => ({ term, ...def }));
  let filter = '', expanded = '';

  function visible() {
    const q = filter.toLowerCase();
    if (!q) return entries;
    return entries.filter(e =>
      e.term.toLowerCase().includes(q) ||
      e.meaning.toLowerCase().includes(q) ||
      (e.tools || []).some(t => t.toLowerCase().includes(q)) ||
      (e.capabilities || []).some(c => c.toLowerCase().includes(q))
    );
  }

  function badge(text, color) {
    return element('span', { style: {
      fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.5px',
      padding: '1px 5px', borderRadius: '3px', whiteSpace: 'nowrap',
      background: color, color: '#fff',
    } }, text);
  }

  function render() {
    const items = visible();
    status.textContent = items.length + ' / ' + entries.length + ' terms';
    listHost.replaceChildren(...items.map(entry => {
      const isOpen = expanded === entry.term;
      const toolBadges = (entry.tools || []).map(t => badge(t, 'rgba(79,195,247,0.5)'));
      const capBadges = (entry.capabilities || []).map(c => badge(c, 'rgba(129,199,132,0.4)'));

      const header = element('div', { style: {
        display: 'flex', gap: '6px', alignItems: 'baseline', cursor: 'pointer',
      } }, [
        element('span', { style: { fontSize: '10px', color: 'var(--muted)', transition: 'transform 0.15s', transform: isOpen ? 'rotate(90deg)' : 'rotate(0)' } }, '\u25B6'),
        element('span', { style: { fontWeight: 'bold', fontSize: '12px' } }, entry.term),
      ]);

      const summary = element('div', { style: { fontSize: '11px', color: 'var(--muted)', marginTop: '2px' } }, entry.meaning);

      const detail = isOpen ? element('div', { style: { marginTop: '6px', paddingLeft: '14px', display: 'flex', flexDirection: 'column', gap: '4px' } }, [
        toolBadges.length ? element('div', { style: { display: 'flex', gap: '3px', flexWrap: 'wrap', alignItems: 'center' } }, [
          element('span', { style: { fontSize: '10px', color: 'var(--muted)', width: '32px' } }, 'tools'), ...toolBadges,
        ]) : null,
        capBadges.length ? element('div', { style: { display: 'flex', gap: '3px', flexWrap: 'wrap', alignItems: 'center' } }, [
          element('span', { style: { fontSize: '10px', color: 'var(--muted)', width: '32px' } }, 'caps'), ...capBadges,
        ]) : null,
        entry.source ? element('div', { style: { fontSize: '10px', color: 'var(--accent, #4fc3f7)' } }, entry.source) : null,
      ].filter(Boolean)) : null;

      const row = element('div', {
        role: 'listitem',
        tabIndex: 0,
        style: {
          padding: '6px 8px',
          borderRadius: '4px',
          border: isOpen ? '1px solid var(--accent, #4fc3f7)' : '1px solid transparent',
          marginBottom: '2px',
          transition: 'border-color 0.15s',
        },
      }, [header, summary, detail].filter(Boolean));

      row.addEventListener('click', () => { expanded = isOpen ? '' : entry.term; render(); });
      row.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); expanded = isOpen ? '' : entry.term; render(); } });
      return row;
    }));
  }

  let timer;
  search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { filter = search.value; render(); }, 120);
  });

  root.append(search, status, listHost);
  render();

  return { section: root, dispose() { clearTimeout(timer); root.remove(); } };
}
