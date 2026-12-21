import test from 'node:test';
import assert from 'node:assert/strict';
import { createScopedContext } from '../dist/core/data.js';

const source = (sourceId = 'game', scopeId = 'project-a') => createScopedContext({ sourceId, scopeId });
const select = (owner, recordId = 'same', revision = 1) => owner.publish({ recordId, revision });
test('shared selection and independent same-ID contexts remain isolated', () => {
  const a = source(), b = source('game', 'project-b'), inventory = source('inventory', 'demo'), finance = source('finance', 'demo');
  const viewer = a.bind(), tree = a.bind(), inspector = b.bind(), stock = inventory.bind(), taxes = finance.bind();
  for (const owner of [a,b,inventory,finance]) select(owner);
  const targets = [inspector,stock,taxes].map(binding => binding.capture());
  const seen = [];
  tree.subscribe(value => seen.push(value.recordId));
  select(a, 'other', 2);
  assert.equal(viewer.snapshot.recordId, 'other');
  assert.deepEqual(seen, ['same','other']);
  for (const [i,binding] of [inspector,stock,taxes].entries()) {
    assert.equal(binding.snapshot.recordId,'same');
    assert.equal(binding.isCurrent(targets[i]),true);
    assert.throws(() => viewer.assertCurrent(targets[i]),/foreign/);
  }
});

test('same scope can have independent selection; tokens are consumer-specific and immutable', () => {
  const a = source(), b = source();
  const first = a.bind(), second = a.bind(), independent = b.bind();
  select(a); select(b);
  const target = first.capture();
  assert.equal(Object.isFrozen(target),true);
  assert.equal(Object.isFrozen(first.snapshot),true);
  assert.throws(() => second.assertCurrent(target),/foreign/);
  assert.throws(() => first.assertCurrent({...target}),/foreign/);
  select(b,'another');
  assert.equal(first.assertCurrent(target),target);
  select(a,'same',2);
  assert.throws(() => first.assertCurrent(target),/Stale/);
});

test('A to B to A invalidates old targets even with the same revision', () => {
  const owner = source(), binding = owner.bind();
  select(owner); const first = binding.capture();
  select(owner,'other'); select(owner);
  assert.equal(binding.isCurrent(first),false);
  assert.equal(binding.isCurrent(binding.capture()),true);
});

test('missing/loading/error and unknown revision fail closed; invalid publication retains state', () => {
  const owner = source(), binding = owner.bind();
  assert.throws(() => binding.capture(),/unavailable/);
  select(owner); const first = binding.capture();
  assert.throws(() => owner.publish({recordId:'',revision:2}),/Invalid/);
  assert.equal(binding.isCurrent(first),true);
  for (const state of ['loading','missing','error']) {
    owner.publish({state,error:state==='error'?'Unavailable':''});
    assert.equal(binding.snapshot.state,state);
    assert.throws(() => binding.capture(),/unavailable/);
    assert.equal(binding.isCurrent(first),false);
  }
  owner.publish({recordId:'same'});
  assert.throws(() => binding.capture(),/unavailable/);
  assert.throws(() => createScopedContext({sourceId:'game'}),/Explicit/);
});

test('consumer disposal/unsubscribe/external abort leave other consumers and source intact', () => {
  const owner = source(), a = owner.bind(), b = owner.bind();
  select(owner); const token = a.capture(), external = new AbortController();
  let aCalls=0,bCalls=0,externalCalls=0,unsubCalls=0;
  a.subscribe(() => aCalls++); b.subscribe(() => bCalls++);
  b.subscribe(() => externalCalls++,{signal:external.signal});
  const unsubscribe = b.subscribe(() => unsubCalls++);
  unsubscribe(); external.abort(); a.dispose(); select(owner,'next');
  assert.deepEqual([aCalls,bCalls,externalCalls,unsubCalls],[1,2,1,1]);
  assert.equal(a.isCurrent(token),false);
  assert.throws(() => a.capture());
  const reopened = owner.bind();
  assert.equal(reopened.snapshot.recordId,'next');
  const current = b.capture(); owner.dispose();
  assert.equal(b.isCurrent(current),false);
  assert.throws(() => reopened.snapshot);
  assert.throws(() => owner.bind());
  assert.throws(() => select(owner));
});

test('deferred source-owned write rejects stale selection, stale revision, and denied authorization', async () => {
  const owner = source(), binding = owner.bind();
  const records = new Map([['same',{value:0,revision:1}],['other',{value:10,revision:1}]]);
  let allowed = true;
  async function apply(target, value) {
    await Promise.resolve();
    binding.assertCurrent(target);
    if (!allowed || target.sourceId !== 'game' || target.scopeId !== 'project-a') throw Error('Denied');
    const record = records.get(target.recordId);
    if (!record || record.revision !== target.revision) throw Error('Revision conflict');
    records.set(target.recordId,{value,revision:record.revision+1});
    select(owner,target.recordId,record.revision+1);
  }
  select(owner); const stale = apply(binding.capture(),99); select(owner,'other');
  await assert.rejects(stale,/Stale/);
  assert.equal(records.get('same').value,0); assert.equal(records.get('other').value,10);
  select(owner,'same',0); await assert.rejects(apply(binding.capture(),99),/Revision conflict/);
  select(owner); allowed=false; await assert.rejects(apply(binding.capture(),99),/Denied/);
  allowed=true; await apply(binding.capture(),3);
  assert.deepEqual(records.get('same'),{value:3,revision:2});
  assert.equal(records.get('other').value,10);
});
