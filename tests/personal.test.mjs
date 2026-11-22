import test from 'node:test';
import assert from 'node:assert/strict';
import { profileValue, COMMUNICATION_TYPES, communicationMethod, communicationLink } from '../dist/core/personal.js';

test('session profile accepts bounded fields without inventing account or player state', () => {
  const value = profileValue({ name: ' Alex ', handle: 'alex-one', email: 'alex@example.com', bio: 'Hello', userId: 'not-authority', level: 99 });
  assert.deepEqual(value, { name: 'Alex', handle: 'alex-one', email: 'alex@example.com', bio: 'Hello' });
  assert.ok(Object.isFrozen(value));
  assert.throws(() => profileValue(null));
  assert.throws(() => profileValue([]));
  assert.throws(() => profileValue({ name: 'x'.repeat(81) }));
  assert.throws(() => profileValue({ handle: 'not a handle' }));
  assert.throws(() => profileValue({ email: 'alex@example.com?bcc=elsewhere@example.com' }));
});
test('communication handoffs are explicit typed links, without sending content', () => {
  const method = (kind, address) => ({ id: 'method-one', label: 'Contact', kind, address });
  assert.equal(communicationLink(method('email', 'alex+work@example.com')), 'mailto:alex%2Bwork%40example.com');
  assert.equal(communicationLink(method('phone', '+1 (202) 555-0123')), 'tel:+12025550123');
  assert.equal(communicationLink(method('whatsapp', '+1 202 555 0123')), 'https://wa.me/12025550123');
  assert.equal(communicationLink(method('chat', 'https://chat.example.com/room')), 'https://chat.example.com/room');
  assert.equal(communicationLink(method('service', 'https://example.com')), 'https://example.com/');
  assert.equal(COMMUNICATION_TYPES.length, 5);
  assert.ok(Object.isFrozen(communicationMethod(method('email', 'alex@example.com'))));
});
test('invalid types, addresses, credentials and executable links are rejected', () => {
  const method = (kind, address) => ({ id: 'method', label: 'Contact', kind, address });
  for (const address of ['javascript:alert(1)', 'data:text/html,hello', 'http://example.com', 'https://user:password@example.com']) assert.throws(() => communicationLink(method('chat', address)));
  for (const address of ['2025550123', '+0 202 555 0123', '+1-call-now', '+12025550123\r\nother']) assert.throws(() => communicationLink(method('phone', address)));
  assert.throws(() => communicationLink(method('unknown', 'https://example.com')));
  assert.throws(() => communicationLink(method('email', 'alex@example.com\nBcc:elsewhere@example.com')));
  assert.throws(() => communicationMethod({ ...method('email', 'a@example.com'), label: '' }));
});
