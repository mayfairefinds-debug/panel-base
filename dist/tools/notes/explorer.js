import { element, text } from '../../atoms/ui.js';
import { button, input, select } from '../../atoms/inputs.js';
import { stack, divider, scrollArea } from '../../atoms/layout.js';
import { entryText } from '../../core/notes.js';

export function createNotesExplorer({ repository, onSelect, onNew }) {
  const controller = new AbortController();
  const { signal } = controller;
  let notebooks = [], activeFilter = '', activeTag = null, sortBy = 'updated';

  const searchInput = input({ label: 'Search notebooks', placeholder: 'Search…', type: 'search' });
  const tagFilter = select([], { label: 'Filter by tag', onChange: value => { activeTag = value || null; render(); } });
  const sortSelect = select([
    { value: 'updated', label: 'Recent' },
    { value: 'created', label: 'Oldest' },
    { value: 'title', label: 'Title' },
    { value: 'entries', label: 'Most notes' },
  ], { label: 'Sort', value: 'updated', onChange: value => { sortBy = value; render(); } });
  const newBtn = button('+ New notebook', { variant: 'primary', onClick: () => onNew?.() });

  searchInput.addEventListener('input', () => { activeFilter = searchInput.value.toLowerCase(); render(); });

  const listContainer = element('div', { 'aria-label': 'Notebooks', role: 'list', style: { display: 'flex', flexDirection: 'column', gap: '2px' } });
  const countStatus = element('p', { role: 'status', style: { margin: '0', fontSize: '12px', opacity: '0.6', padding: '0 4px' } });

  function bookWords(book) {
    let words = 0;
    for (const entry of book.entries) {
      const t = entryText(entry);
      if (t) words += t.split(/\s+/).filter(Boolean).length;
    }
    return words;
  }

  function render() {
    let filtered = notebooks;
    if (activeFilter) filtered = filtered.filter(book =>
      book.title.toLowerCase().includes(activeFilter) ||
      (book.tags || []).some(tag => tag.includes(activeFilter)) ||
      book.entries.some(entry => entryText(entry).toLowerCase().includes(activeFilter))
    );
    if (activeTag) filtered = filtered.filter(book => (book.tags || []).includes(activeTag));

    const sorters = {
      updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
      created: (a, b) => a.createdAt.localeCompare(b.createdAt),
      title: (a, b) => a.title.localeCompare(b.title),
      entries: (a, b) => b.entries.length - a.entries.length,
    };
    filtered.sort(sorters[sortBy] || sorters.updated);

    const allTags = [...new Set(notebooks.flatMap(book => book.tags || []))].sort();
    tagFilter.replaceChildren(
      element('option', { value: '' }, 'All tags'),
      ...allTags.map(tag => element('option', { value: tag }, tag))
    );
    if (activeTag) tagFilter.value = activeTag;

    const rows = filtered.map(book => {
      const tags = (book.tags || []);
      const words = bookWords(book);
      const kinds = book.entries.reduce((counts, entry) => { counts[entry.kind] = (counts[entry.kind] || 0) + 1; return counts; }, {});
      const kindSummary = Object.entries(kinds).map(([k, v]) => `${v} ${k}`).join(', ') || 'empty';
      const date = new Date(book.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

      const row = element('button', {
        type: 'button', role: 'listitem',
        style: { display: 'flex', flexDirection: 'column', gap: '2px', padding: '8px 10px', border: 'none', background: 'var(--surface-1, #222)', borderRadius: '6px', cursor: 'pointer', textAlign: 'left', color: 'inherit', width: '100%' },
      }, [
        element('span', { style: { fontWeight: '600', fontSize: '14px' } }, book.title || 'Untitled'),
        element('span', { style: { fontSize: '12px', opacity: '0.6' } }, `${kindSummary} · ${words} words · ${date}`),
        tags.length ? element('span', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '2px' } },
          tags.map(tag => element('span', { style: { fontSize: '11px', padding: '1px 6px', borderRadius: '8px', background: 'var(--primary-bg, #335)', color: 'var(--primary-fg, #adf)' } }, tag))
        ) : null,
      ].filter(Boolean));
      row.addEventListener('click', () => onSelect?.(book.id));
      return row;
    });

    listContainer.replaceChildren(...rows);
    countStatus.textContent = `${filtered.length} of ${notebooks.length} notebooks`;
  }

  async function refresh(loadedBooks) {
    notebooks = loadedBooks || [];
    render();
  }

  const section = stack([
    stack([searchInput, stack([tagFilter, sortSelect], { direction: 'row', gap: '6px' }), newBtn], { gap: '6px', style: { padding: '8px 10px' } }),
    divider(),
    countStatus,
    scrollArea(listContainer, { style: { flex: '1', minHeight: '0' } }),
  ], { gap: '4px', style: { height: '100%', display: 'flex', flexDirection: 'column' } });

  function dispose() { controller.abort(); }
  return { section, refresh, dispose };
}
