import { formatValue } from '../core/format.js';
import { useAnimatedNumber } from '../platform/foundation.js';
import { element } from '../atoms/ui.js';
export const value = (data, options = {}) => element('span', { 'data-ui': 'value' }, formatValue(data, options));
export function stat(data, { label = '', animate = false, from = 0, ...options } = {}) {
  const number = element('strong', {}, formatValue(data, options)), node = element('div', { 'data-ui': 'stat' }, [element('small', {}, label), element('div', {}, number)]);
  node.dispose = animate && Number.isFinite(data) ? useAnimatedNumber(from, data, n => number.textContent = formatValue(n, options), { host: node }) : () => {}; return node;
}
export const delta = (change, { percent = true, label = 'Change', favorable = 'up' } = {}) => element('span', { 'data-ui': 'delta', 'data-tone': change === 0 ? 'neutral' : (change > 0) === (favorable === 'up') ? 'success' : 'danger', 'aria-label': `${label}: ${formatValue(change, { type: percent ? 'percent' : 'number', signDisplay: 'always' })}` }, [change > 0 ? '↗' : change < 0 ? '↘' : '→', formatValue(change, { type: percent ? 'percent' : 'number', signDisplay: 'always' })]);
export const status = (label, { tone = 'success', live = false } = {}) => element('span', { 'data-ui': 'status', 'data-tone': tone, 'data-live': live }, [element('i', { 'aria-hidden': 'true' }), label]);
export const chip = (label, { kind = 'pill', tone = 'neutral', onRemove } = {}) => element('span', { 'data-ui': 'chip', 'data-kind': kind, 'data-tone': tone }, [label, onRemove ? element('button', { type: 'button', 'aria-label': `Remove ${label}`, onClick: onRemove }, '×') : null]);
export const counter = (count, { max = 99, label = 'items' } = {}) => element('span', { 'data-ui': 'counter', 'aria-label': `${count} ${label}` }, count > max ? `${max}+` : count);
export function rating(score, { max = 5, editable = false, onChange = () => {} } = {}) {
  if (!Number.isFinite(score) || max < 1) throw new TypeError('Invalid rating');
  if (!editable) return element('span', { role: 'img', 'aria-label': `${score} out of ${max}` }, Array.from({ length: max }, (_, i) => i < Math.round(score) ? '★' : '☆').join(''));
  const name = `rating-${crypto.randomUUID()}`; return element('fieldset', {}, [element('legend', {}, 'Rating'), ...Array.from({ length: max }, (_, i) => element('label', {}, [element('input', { type: 'radio', name, value: i + 1, checked: i + 1 === score, onChange: () => onChange(i + 1) }), `${i + 1}★`]))]);
}
export const keyValue = (label, data, options) => element('div', { 'data-ui': 'key-value' }, [element('span', {}, label), value(data, options)]);
