import { element } from '../atoms/ui.js';
import { button } from '../atoms/inputs.js';
import { createInventoryEditor } from './inventory-editor.js';

/** Keeps each inventory editor's draft/optimistic version in its own session slot. */
export function createItemViewer({ client, onSaved, onStoreSaved, onRepaired, onReview, onInspect }) {
  const root = element('section', { className: 'merchant-catalog', 'aria-label': 'Item inventory details' }), editors = new Map();
  let session, active, disposed = false;
  function disconnect() { for (const editor of editors.values()) editor.dispose(); editors.clear(); active = null; session = null; root.replaceChildren(); }
  root.connect = value => { disconnect(); session = { ...value }; };
  root.inspect = async item => {
    if (!session || disposed || !item) return false;
    let editor = editors.get(item.id);
    if (!editor) { editor = createInventoryEditor({ client, onSaved, onStoreSaved, onRepaired, onReview, onInspect }); editor.connect(session); editors.set(item.id, editor); }
    if (active !== editor) { active?.closeSurfaces?.(); root.replaceChildren(editor); active = editor; }
    onInspect(item.localId || (!item.storeOnly ? item.id : null));
    return editor.inspect(item);
  };
  Object.defineProperty(root, 'isDirty', { get: () => !!active?.isDirty });
  Object.defineProperty(root, 'isBusy', { get: () => !!active?.isBusy });
  root.saveEdits = () => active?.saveEdits() ?? Promise.resolve(true);
  root.clearEdits = () => active?.clearEdits();
  root.disconnect = disconnect;
  root.dispose = () => { disconnect(); disposed = true; };
  return root;
}
