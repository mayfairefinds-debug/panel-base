import { parseSpine } from '../../core/spine-data.js';
import { createSpineList } from './spine-list.js';
import { createSpineDetail } from './spine-detail.js';
import { createSpineFlowchart } from './spine-flowchart.js';
import { createSpineSearch } from './spine-search.js';
import { element } from '../../atoms/ui.js';

export function createSpineStudio() {
  let list, detail, flowchart, search, disposed = false;

  function mount(parsed) {
    detail = createSpineDetail({ parsed });
    list = createSpineList({
      parsed,
      onSelect(item) { detail.show(item); },
    });
    flowchart = createSpineFlowchart({ parsed });
    search = createSpineSearch({
      parsed,
      onSelect(item) { detail.show(item); list.select(item.id); },
    });
  }

  async function init(source) {
    try {
      if (typeof source !== 'string' || !source.trim()) throw new Error('No spine source provided');
      const parsed = parseSpine(source);
      if (disposed) return;
      mount(parsed);
    } catch (error) {
      if (disposed) return;
      const message = element('p', { role: 'alert' }, 'Spine View: ' + error.message);
      list = { section: message, dispose() {} };
      detail = { section: element('p', {}, ''), show() {}, dispose() {} };
      flowchart = { section: element('p', {}, ''), dispose() {} };
      search = { section: element('p', {}, ''), dispose() {} };
    }
  }

  return {
    get sections() {
      return {
        list: list?.section,
        detail: detail?.section,
        flowchart: flowchart?.section,
        search: search?.section,
      };
    },
    init,
    dispose() {
      disposed = true;
      list?.dispose();
      detail?.dispose();
      flowchart?.dispose();
      search?.dispose();
    },
  };
}
