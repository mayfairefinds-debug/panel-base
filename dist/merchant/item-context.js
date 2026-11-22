/** Session-only selection shared by application tools. Never writes item records. */
export function createItemContext({ onSelect = () => {}, canSelect = () => true, onHeld = () => {} } = {}) {
  let scope, current = null, generation = 0;
  return {
    get current() { return current && { ...current }; },
    connect(value) { generation++; scope = { userId: value.userId, workspaceId: value.workspaceId }; current = null; },
    clear() { generation++; scope = null; current = null; },
    select(value, { reason = 'activate' } = {}) {
      if (!scope || !value || typeof value.id !== 'string' || !value.id || !['review', 'identify', 'inventory'].includes(value.kind)) return false;
      if (current?.id === value.id && current.kind === value.kind) return true;
      if (!canSelect(current, value, { reason })) { onHeld({ reason }); return false; }
      current = { id: value.id, kind: value.kind, ...(value.item ? { item: value.item } : {}) };
      const own = generation, selected = current;
      onSelect({ ...current }, { reason, isCurrent: () => own === generation && current === selected });
      return true;
    },
  };
}
