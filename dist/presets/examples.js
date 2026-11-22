import { normalizeSummary } from '../core/summary.js';

/** Business examples are data presets of shared atoms, never custom widgets. */
export const EXAMPLE_PRESETS = Object.freeze([
  Object.freeze({ id: 'sales', label: 'Sales', icon: 'chart', description: 'Revenue, orders and visitors. The preset chooses the priority and formatting.' }),
  Object.freeze({ id: 'queue', label: 'Work queue', icon: 'tool', description: 'Waiting, active and completed work. The same panel and summary render different information.' }),
  Object.freeze({ id: 'service', label: 'Service health', icon: 'activity', description: 'Requests, latency and failures. Status meaning belongs to the data preset.' }),
]);

export function exampleSnapshot(id, tick = 0, { live = false } = {}) {
  const preset = EXAMPLE_PRESETS.find(item => item.id === id);
  if (!preset) throw new RangeError('Unknown example preset');
  if (typeof live !== 'boolean') throw new TypeError('Live state must be boolean');
  if (!Number.isInteger(tick) || tick < 0 || tick > 1000000) throw new RangeError('Tick must be a nonnegative integer up to 1000000');
  let items;
  let primary;
  if (id === 'sales') {
    primary = index => 2840 + index * 37;
    items = [
      { id: 'revenue', label: 'Revenue', value: primary(tick), format: 'currency', currency: 'USD' },
      { id: 'orders', label: 'Orders', value: 24 + tick, format: 'number' },
      { id: 'visitors', label: 'Visitors', value: 128 + tick % 15, format: 'number' },
    ];
  } else if (id === 'queue') {
    primary = index => 8 + index % 12;
    items = [
      { id: 'waiting', label: 'Waiting', value: primary(tick), format: 'number' },
      { id: 'active', label: 'Active', value: 3 + tick % 4, format: 'number' },
      { id: 'completed', label: 'Completed', value: 21 + tick * 2, format: 'number' },
    ];
  } else {
    primary = index => 235 + index * 13;
    items = [
      { id: 'requests', label: 'Requests', value: primary(tick), format: 'number' },
      { id: 'latency', label: 'Latency · ms', value: 42 + tick % 12 * 3, format: 'number' },
      { id: 'failures', label: 'Failures', value: tick % 7 === 6 ? 1 : 0, format: 'number' },
    ];
  }
  const warning = id === 'service' && tick % 7 === 6;
  const history = Array.from({ length: Math.min(24, tick + 1) }, (_, index) => primary(Math.max(0, tick - 23) + index));
  return normalizeSummary({
    label: `${preset.label} example`, icon: preset.icon, items,
    status: { label: warning ? 'Simulated warning' : live ? 'Simulated feed' : 'Simulation paused', tone: warning ? 'warning' : live ? 'success' : 'neutral', live },
    tracker: { label: `${items[0].label} · simulated history`, values: history },
  });
}
