import { element } from '../../atoms/ui.js';
import { stack } from '../../atoms/layout.js';
import { tree } from '../../display/collections.js';

export function createSpineDetail({ parsed }) {
  const root = stack([]);
  const notice = element('p', { role: 'status', style: { color: 'var(--muted)' } }, 'Select a work item');
  root.append(notice);

  function row(label, value) {
    return element('div', { 'data-ui': 'key-value', style: { display: 'flex', gap: '8px', padding: '3px 0', borderBottom: '1px solid var(--line, #333)' } }, [
      element('span', { style: { fontWeight: 'bold', minWidth: '80px', flexShrink: '0', fontSize: '11px' } }, label),
      element('span', { style: { fontSize: '12px', wordBreak: 'break-word' } }, value),
    ]);
  }

  function linkList(links) {
    if (!links.length) return 'None';
    return element('span', {}, links.map((link, i) => {
      const parts = [];
      if (i > 0) parts.push(', ');
      parts.push(element('a', { href: link.href, target: '_blank', rel: 'noopener', style: { color: 'var(--accent, #4fc3f7)' } }, link.label || link.href));
      return element('span', {}, parts);
    }));
  }

  function relatedItems(item) {
    const related = [];
    for (const link of item.ownerLinks) {
      const others = parsed.workItems.filter(w =>
        w.id !== item.id && w.ownerLinks.some(ol => ol.href === link.href)
      );
      for (const other of others) {
        if (!related.some(r => r.id === other.id)) {
          related.push({ id: other.id, name: other.name, via: link.label });
        }
      }
    }
    return related;
  }

  function branchesForItem(item) {
    const id = item.id.toLowerCase();
    return parsed.branches.filter(b =>
      b.track.toLowerCase().includes(id) || b.branch.toLowerCase().includes(id)
    );
  }

  function show(item) {
    if (!item) { root.replaceChildren(notice); return; }

    const related = relatedItems(item);
    const branches = branchesForItem(item);

    const treeData = [];
    if (item.ownerLinks.length) {
      treeData.push({
        label: 'Owning contracts (' + item.ownerLinks.length + ')',
        open: true,
        children: item.ownerLinks.map(link => ({ label: link.label + ' → ' + link.href })),
      });
    }
    if (related.length) {
      treeData.push({
        label: 'Related items (' + related.length + ')',
        open: true,
        children: related.map(r => ({ label: r.id + ': ' + r.name + ' (via ' + r.via + ')' })),
      });
    }
    if (branches.length) {
      treeData.push({
        label: 'Branches (' + branches.length + ')',
        open: false,
        children: branches.map(b => ({
          label: b.track + ': ' + b.branch,
          children: [
            { label: 'Revision: ' + b.revision.slice(0, 12) },
            { label: 'State: ' + b.state },
          ],
        })),
      });
    }

    const termMatches = parsed.terms.filter(t =>
      t.aliases.some(a => a.toLowerCase().includes(item.id.toLowerCase()) ||
        item.aliases.some(ia => a.toLowerCase().includes(ia.toLowerCase())))
    );
    if (termMatches.length) {
      treeData.push({
        label: 'Term routes (' + termMatches.length + ')',
        open: false,
        children: termMatches.map(t => ({
          label: t.aliases.join(', '),
          children: [
            { label: 'Source: ' + t.source },
            ...t.contractLinks.map(cl => ({ label: cl.label + ' → ' + cl.href })),
          ],
        })),
      });
    }

    root.replaceChildren(
      row('ID', item.id),
      row('Name', item.name),
      row('State', item.state.full),
      row('Progress', item.progress + '%'),
      row('Contracts', linkList(item.ownerLinks)),
      row('Next gate', item.gate),
      element('div', { style: { marginTop: '8px' } }, treeData.length ? [tree(treeData)] : []),
    );
  }

  return { section: root, show, dispose() { root.remove(); } };
}
