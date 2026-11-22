/** Session profile data; never an authenticated identity or permission record. */
export function profileValue(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw new TypeError('Profile values must be plain records');
  const limits = { name: 80, handle: 40, email: 254, bio: 500 };
  const result = {};
  for (const [key, limit] of Object.entries(limits)) {
    const field = value[key] ?? '';
    if (typeof field !== 'string' || field.length > limit || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(field)) throw new TypeError(`Invalid profile ${key}`);
    result[key] = field.trim();
  }
  if (result.handle && !/^[a-zA-Z0-9_.-]{1,40}$/.test(result.handle)) throw new TypeError('Use letters, numbers, dots, dashes or underscores for the handle');
  if (result.email && !/^[^\s@<>?&#\r\n]+@[^\s@<>?&#\r\n]+\.[^\s@<>?&#\r\n]+$/.test(result.email)) throw new TypeError('Enter a valid email address');
  return Object.freeze(result);
}
export const COMMUNICATION_TYPES = Object.freeze([
  Object.freeze({ id: 'email', label: 'Email', hint: 'Email address', placeholder: 'person@example.com' }),
  Object.freeze({ id: 'phone', label: 'Phone', hint: 'International number including country code', placeholder: '+1 202 555 0123' }),
  Object.freeze({ id: 'whatsapp', label: 'WhatsApp', hint: 'International WhatsApp number including country code', placeholder: '+1 202 555 0123' }),
  Object.freeze({ id: 'chat', label: 'Chat app', hint: 'HTTPS conversation or service link; no passwords or tokens', placeholder: 'https://chat.example.com/' }),
  Object.freeze({ id: 'service', label: 'Other service', hint: 'HTTPS service link; no passwords or tokens', placeholder: 'https://example.com/' }),
]);
export function communicationMethod(value) {
  if (!value || typeof value.id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(value.id)) throw new TypeError('Invalid method ID');
  if (!COMMUNICATION_TYPES.some(type => type.id === value.kind)) throw new TypeError('Choose a supported communication method');
  if (typeof value.label !== 'string' || !value.label.trim() || value.label.length > 80) throw new TypeError('Enter a label up to 80 characters');
  if (typeof value.address !== 'string' || !value.address.trim() || value.address.length > 2048 || /[\r\n\u0000]/.test(value.address)) throw new TypeError('Enter a valid address');
  let address = value.address.trim();
  if (value.kind === 'email') { profileValue({ email: address }); }
  else if (['phone', 'whatsapp'].includes(value.kind)) {
    if (!/^[+\d ()\-.]+$/.test(address)) throw new TypeError('Use an international number including + and country code');
    address = address.replace(/[ ()\-.]/g, '');
    if (!/^\+[1-9]\d{6,14}$/.test(address)) throw new TypeError('Use an international number including + and country code');
  } else {
    const url = new URL(address);
    if (url.protocol !== 'https:' || url.username || url.password) throw new TypeError('Use an HTTPS link without embedded credentials');
    address = url.href;
  }
  return Object.freeze({ id: value.id, kind: value.kind, label: value.label.trim(), address });
}
export function communicationLink(value) {
  const method = communicationMethod(value);
  if (method.kind === 'email') return `mailto:${encodeURIComponent(method.address)}`;
  if (method.kind === 'phone') return `tel:${method.address}`;
  if (method.kind === 'whatsapp') return `https://wa.me/${method.address.slice(1)}`;
  return method.address;
}
