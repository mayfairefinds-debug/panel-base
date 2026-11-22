const INPUT_TYPES = new Set(['text', 'search', 'email', 'url', 'tel', 'number', 'date', 'datetime-local', 'time', 'month', 'week', 'color', 'range', 'checkbox']);
export function nativeFieldAdapter(control) {
  if (!(control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement) || control instanceof HTMLInputElement && !INPUT_TYPES.has(control.type)) throw new TypeError('Use a supported native field or supply an explicit adapter; password/file/hidden/radio inputs are not auto-bound');
  const readFrom = node => node instanceof HTMLInputElement && node.type === 'checkbox' ? node.checked : node instanceof HTMLSelectElement && node.multiple ? [...node.selectedOptions].map(option => option.value) : node.value;
  function assign(node, value) {
    if (node instanceof HTMLInputElement && node.type === 'checkbox') { if (typeof value !== 'boolean') throw new TypeError('Choose true or false'); node.checked = value; }
    else if (node instanceof HTMLSelectElement && node.multiple) { if (!Array.isArray(value)) throw new TypeError('Choose selection values'); for (const item of value) if (![...node.options].some(option => option.value === item && !option.disabled)) throw new Error('Choose a configured option value'); [...node.options].forEach(option => option.selected = value.includes(option.value)); }
    else { node.value = String(value ?? ''); if (node.value !== String(value ?? '')) throw new Error('Use a value accepted by this field type'); }
  }
  const createEditor = value => {
    const editor = control.cloneNode(true);
    for (const name of ['id', 'name', 'form', 'style', 'class', 'autofocus', 'aria-describedby', 'aria-labelledby', 'aria-errormessage', 'data-info-key']) editor.removeAttribute(name);
    for (const attribute of [...editor.attributes]) if (/^on/i.test(attribute.name)) editor.removeAttribute(attribute.name);
    editor.disabled = false; editor.readOnly = false; editor.setAttribute('aria-label', 'Proposed field value'); assign(editor, value); return editor;
  };
  const validate = value => { const editor = createEditor(value); if (!editor.checkValidity()) throw new Error(editor.validationMessage || 'This value does not satisfy the field constraints'); };
  return {
    read: () => readFrom(control),
    editable: () => !control.matches(':disabled') && !control.readOnly,
    type: control instanceof HTMLSelectElement ? 'selection' : control.type,
    createEditor,
    readEditor: readFrom,
    validate,
    write(value) { if (control.matches(':disabled') || control.readOnly) throw new Error('This field cannot be changed'); validate(value); assign(control, value); control.dispatchEvent(new Event('input', { bubbles: true, composed: true })); control.dispatchEvent(new Event('change', { bubbles: true, composed: true })); },
    useText(editor, value, insertion = 'replace') {
      let next = value;
      if (editor instanceof HTMLInputElement && editor.type === 'checkbox') { if (!['true', 'false'].includes(value.trim())) throw new Error('For a checkbox, use exactly true or false'); next = value.trim() === 'true'; }
      else if (editor instanceof HTMLSelectElement && editor.multiple) next = value.split('\n').filter(Boolean);
      else if (insertion === 'append') { if (typeof readFrom(editor) !== 'string' || ['number', 'date', 'time', 'range', 'color'].includes(editor.type)) throw new Error('Appending text is only supported for text fields'); next = readFrom(editor) + value; }
      assign(editor, next);
    },
  };
}
