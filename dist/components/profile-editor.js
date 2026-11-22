import { profileValue } from '../core/personal.js';
import { element, avatar } from '../atoms/ui.js';
import { button, input, field } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';

/** Local profile composition. A host may supply commit semantics; no account or I/O. */
export function createProfileEditor({ value = {}, onApply } = {}) {
  if (onApply !== undefined && typeof onApply !== 'function') throw new TypeError('Profile commit adapter must be a function');
  let current = profileValue(value), revision = 0, expected = 0, dirty = false, disposed = false, pending = false;
  const history = [], abort = new AbortController();
  const preview = element('div', { 'data-profile-preview': '' });
  const status = element('p', { role: 'status', 'data-profile-status': '' });
  const controls = {
    name: input({ 'aria-label': 'Display name', maxlength: 80, autocomplete: 'nickname' }),
    handle: input({ 'aria-label': 'Profile handle', maxlength: 40, autocomplete: 'off' }),
    email: input({ type: 'email', 'aria-label': 'Profile email', maxlength: 254, autocomplete: 'off' }),
    bio: input({ type: 'textarea', 'aria-label': 'About you', maxlength: 500 }),
  };
  for (const [key, control] of Object.entries(controls)) control.dataset.atom = key === 'bio' ? 'textarea' : 'input';
  const apply = button('Apply profile', { type: 'submit', 'data-atom': 'button' }), reset = button('Reset draft', { 'data-atom': 'button', onClick: () => resetDraft() });
  const fields = element('fieldset', { style: { border: '0', margin: '0', padding: '0', minWidth: '0' } }, stack([
    ...Object.entries(controls).map(([key, control]) => field(({ name: 'Display name', handle: 'Handle', email: 'Email (optional)', bio: 'About you' })[key], control)),
    element('div', { 'data-profile-actions': '' }, [apply, reset]),
  ]));
  const form = element('form', {}, fields);
  const root = stack([preview, element('p', {}, 'Session-only profile. This is not a signed-in account. Reload clears these details.'), form, status]);
  root.dataset.profileEditor = '';
  function renderPreview() {
    preview.replaceChildren(avatar({ name: current.name || 'Your profile', size: 48 }), element('div', {}, [element('strong', {}, current.name || 'Your profile'), element('p', {}, current.handle ? `@${current.handle}` : 'No handle set'), element('p', {}, current.bio || 'A place for your profile.') ]));
  }
  function resetDraft() {
    if (disposed) return;
    for (const [key, control] of Object.entries(controls)) control.value = current[key];
    expected = revision; dirty = false; status.textContent = '';
  }
  function publish(next) {
    const before = current; current = profileValue(next); revision++;
    history.push(Object.freeze({ revision, before, after: current }));
    renderPreview();
    root.dispatchEvent(new CustomEvent('profile-change', { bubbles: true, detail: { value: current, revision } }));
  }
  form.addEventListener('input', () => { dirty = true; }, { signal: abort.signal });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (disposed || pending) return;
    if (expected !== revision) { status.textContent = 'The profile changed while editing. Reset the draft before applying.'; return; }
    try {
      const proposal = profileValue(Object.fromEntries(Object.entries(controls).map(([key, control]) => [key, control.value])));
      const startedAt = revision; pending = true; fields.disabled = true;
      const result = onApply ? await onApply(proposal, { revision: startedAt, signal: abort.signal }) : proposal;
      if (disposed) return;
      if (onApply && (!result || typeof result !== 'object' || Array.isArray(result))) throw new TypeError('Profile commit adapter must return the applied profile');
      if (revision !== startedAt) throw new Error('The profile changed while applying. Reset the draft and review it.');
      publish(result); resetDraft(); status.textContent = 'Profile updated for this session.';
    } catch (error) { if (!disposed) status.textContent = error.message; }
    finally { pending = false; fields.disabled = false; }
  }, { signal: abort.signal });
  Object.defineProperties(root, { value: { get: () => current }, history: { get: () => Object.freeze([...history]) } });
  root.update = next => { if (disposed) return; publish(next); if (!dirty && !pending) resetDraft(); else status.textContent = 'The profile changed. Reset the draft before applying.'; };
  root.dispose = () => { disposed = true; abort.abort(); };
  renderPreview(); resetDraft();
  return root;
}
