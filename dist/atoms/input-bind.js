/**
 * Binding UI atoms for the input device binding engine.
 * Bindable wrapper and binding list display.
 */

import { element } from './ui.js';
import { button } from './inputs.js';
import { stack } from './layout.js';
import { triggerLabel, sourceIcon } from '../platform/input-bindings.js';

export function bindable(target, bindings, { signal, label: customLabel } = {}) {
  let unbindFn = null;
  let boundPattern = null;

  const indicator = element('button', {
    'aria-label': 'Input binding',
    type: 'button',
    style: {
      width: '18px', height: '18px', borderRadius: '50%', border: '1px solid var(--border, #444)',
      cursor: 'pointer', fontSize: '9px', padding: '0', lineHeight: '16px', textAlign: 'center',
      background: 'var(--surface-1, #252545)', color: 'var(--text, #ccc)', flexShrink: '0',
    },
  }, '♪');

  indicator.addEventListener('click', async (event) => {
    event.stopPropagation();
    if (boundPattern) {
      if (unbindFn) unbindFn();
      boundPattern = null; unbindFn = null;
      indicator.style.background = 'var(--surface-1, #252545)';
      indicator.textContent = '♪';
      indicator.title = 'Click to bind input';
      return;
    }
    indicator.style.background = '#e55';
    indicator.textContent = '?';
    indicator.title = 'Waiting… press a key, pad or button';
    try {
      const pattern = await bindings.learn();
      unbindFn = bindings.bindElement(target, pattern, { label: customLabel });
      boundPattern = pattern;
      indicator.style.background = 'var(--color-accent, #8bd9b2)';
      indicator.style.color = '#000';
      indicator.textContent = triggerLabel(pattern).slice(0, 3);
      indicator.title = `Bound to ${sourceIcon(pattern)} ${triggerLabel(pattern)}. Click to unbind.`;
    } catch {
      indicator.style.background = 'var(--surface-1, #252545)';
      indicator.textContent = '♪';
    }
  }, { signal });

  indicator.title = 'Click to bind input';

  const wrapper = stack([target, indicator], {
    direction: 'row', gap: '3px',
    style: { alignItems: 'center', display: 'inline-flex' },
  });
  wrapper.indicator = indicator;
  wrapper.unbind = () => { if (unbindFn) unbindFn(); boundPattern = null; unbindFn = null; };
  return wrapper;
}

export function bindingList(bindings, { signal } = {}) {
  const list = element('div', { 'aria-label': 'Active bindings', style: { display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '12px' } });

  function render() {
    const entries = bindings.entries;
    list.replaceChildren(
      ...entries.length
        ? entries.map(e => stack([
            element('span', { style: { opacity: '0.5' } }, `${sourceIcon(e.pattern)} ${triggerLabel(e.pattern)}`),
            element('span', {}, `→ ${e.label}`),
            button('×', {
              'aria-label': `Remove binding ${triggerLabel(e.pattern)}`,
              style: { minWidth: '18px', padding: '1px 3px', fontSize: '10px', opacity: '0.5' },
              onClick: () => { bindings.unbind(e.pattern); },
            }),
          ], { direction: 'row', gap: '6px' }))
        : [element('small', { style: { opacity: '0.4' } }, 'No bindings. Click a ♪ indicator to learn.')]
    );
  }

  render();
  bindings.addEventListener('change', render, { signal });
  return list;
}
