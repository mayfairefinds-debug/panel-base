import { listMatching, matchList } from '../core/list-matching.js';
import { element, text } from '../atoms/ui.js';
import { input, field, button } from '../atoms/inputs.js';
import { list } from '../display/collections.js';

/** Native local review; rewriting a line to an exact source ID is an explicit resolution. */
export function createListMatcher(source) {
  const config = listMatching(source), abort = new AbortController();
  const root = element('section', {'data-list-matcher':'', 'aria-label':'List matching review'});
  const results = element('div', {'data-matching-results':''}), notice = element('p', {role:'status'});
  let disposed = false, snapshot = matchList(config);
  const render = () => {
    const describe = row => row.reason ? `Line ${row.line}: ${row.reason}` : row.candidateIds ? `Line ${row.line}, quantity ${row.quantity}: choose an exact ID: ${row.candidateIds.join(', ')}` : row.suggestionIds ? `Line ${row.line}, quantity ${row.quantity}: unmatched. ${row.suggestionIds.length ? `Unconfirmed suggestions: ${row.suggestionIds.join(', ')}` : 'No suggestions.'}` : `${row.line ? `Line ${row.line}: ` : ''}${row.id} × ${row.quantity}`;
    results.replaceChildren(...['confirmed', 'ambiguous', 'unmatched', 'invalid', 'totals'].map(key => element('section', {'data-matching-group':key}, [element('h4', {}, `${key[0].toUpperCase() + key.slice(1)}: ${snapshot[key].length}`), list(snapshot[key], row => text(describe(row)))])));
    notice.textContent = snapshot.ready ? 'All entries resolved. Totals include confirmed matches only.' : 'Review required. Ambiguous, unmatched and invalid entries are excluded from totals.';
  };
  root.append(text('Exact source IDs take priority. Otherwise only configured exact fields confirm a match. Suggestions are unconfirmed. Resolve a line by supplying its exact source ID.'));
  if (config.text !== undefined) {
    const editor = input({type:'textarea', value:config.text, maxLength:16000, rows:6, style:{width:'100%',boxSizing:'border-box'}, 'aria-label':'List entries'});
    const apply = button('Match list');
    editor.addEventListener('input', () => { snapshot = null; results.replaceChildren(); notice.textContent = 'Draft changed. Match list to review current entries.'; }, {signal:abort.signal});
    apply.addEventListener('click', () => {
      try { snapshot = matchList({items:config.items, fields:config.fields, text:editor.value}); render(); }
      catch (error) { snapshot = null; results.replaceChildren(); notice.textContent = error.message; }
    }, {signal:abort.signal});
    root.append(field('List entries', editor, {hint:'One query per line. Optional quantity followed by a Tab, then query. Default quantity is 1. IDs are case-sensitive; no prefix is required.'}), apply);
  }
  root.append(notice, results); render();
  root.snapshot = () => { if (disposed) throw new Error('List matcher disposed'); return snapshot ? structuredClone(snapshot) : null; };
  root.dispose = () => { if (disposed) return; disposed = true; abort.abort(); snapshot = null; root.replaceChildren(); };
  return root;
}
