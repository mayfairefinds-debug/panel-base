import { createFlowchart } from '../../components/flowchart.js';
import { workItemGraph } from '../../core/spine-data.js';
import { element } from '../../atoms/ui.js';
import { stack } from '../../atoms/layout.js';

export function createSpineFlowchart({ parsed }) {
  const root = stack([]);
  const notice = element('p', { role: 'status', style: { color: 'var(--muted)' } });

  try {
    const graph = workItemGraph(parsed);
    if (!graph.nodes.length) {
      notice.textContent = 'No work items to display';
      root.append(notice);
    } else {
      const chart = createFlowchart(graph, { readOnly: true });
      notice.textContent = graph.nodes.length + ' work items, ' + graph.edges.length + ' relationships (read-only)';
      root.append(notice, chart);
    }
  } catch (error) {
    notice.textContent = 'Graph error: ' + error.message;
    root.append(notice);
  }

  return { section: root, dispose() { root.remove(); } };
}
