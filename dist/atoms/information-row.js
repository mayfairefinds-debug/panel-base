import { element } from './ui.js';
import { button } from './inputs.js';
import { fieldValueText } from '../core/input-information.js';
/** Information presentation only. The owner decides what editing changes. */
export function informationRow({ label, value, editable = false, doubleClick = true, onEdit = () => {} }) {
  const text = fieldValueText(value) || 'Empty value';
  const content = editable ? button(text, { 'data-info-value': '', 'aria-label': `${label}: ${text}. Edit value`, onClick: event => { if (event.detail === 0) onEdit(); } }) : element('span', { 'data-info-value': '' }, text);
  if (editable && doubleClick) content.addEventListener('dblclick', event => { event.preventDefault(); onEdit(); });
  return element('div', { 'data-info-row': '' }, [element('small', {}, label), content, editable ? button('Edit', { 'aria-label': `Edit ${label}`, onClick: onEdit }) : null]);
}
