import { element } from '../atoms/ui.js';
import { toggle, field, input, select } from '../atoms/inputs.js';
/** Shared preference editor. The owner chooses persistence and scope. */
export function inputInformationSettings(settings) {
  const status = element('div', { role: 'status', className: 'info-error' }), root = element('div', { 'data-input-settings': '' });
  const controls = new Map();
  function change(patch) { try { settings.update(patch); status.textContent = ''; } catch (error) { status.textContent = error.message; sync(settings.snapshot); } }
  function checkbox(key, label) { const node = toggle(label, { checked: settings.snapshot[key], onChange: event => change({ [key]: event.target.checked }) }); controls.set(key, node.querySelector('input')); return node; }
  const methods = new Map();
  const methodControls = ['type', 'ink', 'audio', 'camera', 'files'].map(method => { const label = ({ type: 'Typing', ink: 'Pen / drawing', audio: 'Voice', camera: 'Camera', files: 'Files' })[method]; const node = toggle(label, { checked: settings.snapshot.inputMethods.includes(method), onChange: () => change({ inputMethods: [...methods].filter(([, node]) => node.checked).map(([name]) => name) }) }); methods.set(method, node.querySelector('input')); return node; });
  const delay = input({ type: 'number', min: 0, max: 5000, step: 50, value: settings.snapshot.delay, 'aria-label': 'Hover delay in milliseconds', onChange: event => change({ delay: Number(event.target.value) }) }); controls.set('delay', delay);
  const insertion = select([{ value: 'replace', label: 'Replace the proposed draft' }, { value: 'append', label: 'Append to text draft' }], { value: settings.snapshot.insertion, label: 'Captured text placement', onChange: event => change({ insertion: event.target.value }) }); controls.set('insertion', insertion);
  root.append(checkbox('enabled', 'Enable information & input'), checkbox('hover', 'Show on hover'), checkbox('focus', 'Show on field focus'), checkbox('doubleClick', 'Double-click values to edit'), checkbox('history', 'Show original & history'), checkbox('multimodal', 'Offer other input methods'), checkbox('annotations', 'Allow separate field notes'), field('Hover delay (ms)', delay), field('Use captured text', insertion), element('fieldset', {}, [element('legend', {}, 'Available input methods'), ...methodControls]), element('p', { style: { color: 'var(--muted)', fontSize: '10px' } }, 'Hover only inspects. Editing requires Apply. Cameras and microphones still require an explicit capture action. Settings changes to input methods take effect when an editor is reopened.'), status);
  function sync(value) { for (const [key, node] of controls) { if (node.type === 'checkbox') node.checked = value[key]; else node.value = value[key]; } for (const [key, node] of methods) node.checked = value.inputMethods.includes(key); }
  const off = settings.subscribe(sync); root.dispose = off; return root;
}
