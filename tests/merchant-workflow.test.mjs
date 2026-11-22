import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../server/merchant/router.mjs';
import { createIntakeSource } from '../dist/merchant/intake-source.js';
import { newDraft } from '../dist/merchant/legacy/src/drafts.js';
import { preferences } from '../dist/merchant/legacy/preferences.mjs';
import { createWorkflowClient } from '../dist/merchant/platform/workflow.js';
import { intakeValues } from '../dist/merchant/legacy/domain.mjs';
import { workingItemFromSaved } from '../dist/merchant/legacy/src/working-item.mjs';

const userId = 'a2000000-0000-0000-0000-000000000001', workspaceId = 'b2000000-0000-0000-0000-000000000001';
const scope = { userId, workspaceId, accessToken: 'fixture-access' };
const settings = preferences({ defaults: { cost: '1', quantity: '1' }, intake: { types: { custom: [{ id: 'custom_earrings', label: 'Fast jewelry', category: 'Earrings' }],
  profiles: { custom_earrings: { entryFields: ['markings','metalTest','notes'] } } } } });
const picture = () => ({ id: crypto.randomUUID(), original: 'fixture-original', ai: 'fixture-ai' });
const deferred = () => { let resolve; const promise = new Promise(done => resolve = done); return { promise, resolve }; };

test('a category differs from its tab name and recorded form identity survives a return', () => {
  const catalog = { auto: { label:'Auto' }, custom_a:{label:'Quick earrings',category:'Earrings'},custom_b:{label:'Detailed earrings',category:'Earrings'} };
  const item = { id:crypto.randomUUID(),version:1,status:'ready_for_review',intake_cost_minor:100,quantity:1,inspection_results:{item_type:'Earrings',intake_form_id:'custom_b'} };
  assert.equal(workingItemFromSaved({item,photos:[]},catalog,Object.keys(catalog)).itemType,'custom_b');
  delete item.inspection_results.intake_form_id;
  assert.equal(workingItemFromSaved({item,photos:[]},catalog,Object.keys(catalog)).itemType,'auto','Ambiguous old records must not guess a tab');
});
function fixture(overrides = {}) {
  const calls = [], records = new Map(), snapshots = [];
  const drafts = { newDraft, readDraft: async key => records.get(key), writeDraft: async (key, value) => { records.set(key, structuredClone(value)); snapshots.push(structuredClone(value)); } };
  const client = { call: async (path, options = {}) => {
    calls.push({ path, options });
    if (overrides.call) return overrides.call(path, options);
    if (path === '/preferences') return { preferences: options.body || settings };
    if (path === '/intake') return { item: { id: options.body.id, version: 1 } };
    if (path.endsWith('/photos') && options.method === 'PATCH') return { version: 2 };
    return { ok: true };
  } };
  return { calls, records, snapshots, drafts, client };
}

test('existing category/test/weight payload is retained and every send uses stable IDs', async () => {
  const f = fixture(); let sent;
  const source = createIntakeSource({ ...f, onSent: id => sent = id }); await source.connect(scope);
  source.selectType('custom_earrings'); source.edit({ weight: '.25', magnet: 'Not attracted', notes: 'Hallmark 925' });
  source.editDetail('custom_earrings','markings','925'); source.editDetail('custom_earrings','metalTest','Silver acid: positive');
  await source.addPhotos([picture(), picture(), picture(), picture(), picture()], source.state.draft.id);
  const id = source.state.draft.id, photoIds = source.state.draft.photos.map(photo => photo.id);
  await source.send();
  assert.equal(sent, id);
  const request = f.calls.find(call => call.path === '/intake').options.body;
  assert.equal(request.itemTypeLabel, 'Earrings'); assert.equal(request.photoCount, 5); assert.equal(request.photos, undefined);
  const values = intakeValues(request); assert.equal(values.category, 'Earrings'); assert.equal(values.inspection_results.weight_g, '0.25');
  assert.equal(values.inspection_results.pricing_details.markings, '925');
  const uploads = f.calls.filter(call => call.options.method === 'PUT' && call.path.includes('/photos/')); assert.equal(uploads.length, 5);
  assert.deepEqual(uploads.map(call => call.path.split('/').at(-1)), photoIds);
  assert.equal(uploads[4].options.body.ai, undefined); assert.equal(uploads[0].options.body.ai, 'fixture-ai');
  assert.deepEqual(f.calls.find(call => call.path.endsWith('/photos') && call.options.method === 'PATCH').options.body.ids, photoIds);
  assert.notEqual(source.state.draft.id, id); assert.equal(source.state.draft.weight, ''); assert.equal(source.state.draft.magnet, '');
  assert.deepEqual(source.state.draft.typeDetails.custom_earrings, {}); assert.equal(source.state.draft.notes, '');
  assert.ok(f.snapshots.some(draft => draft.id === id && draft.frozen && draft.photoOrderRequestId));
  source.dispose();
});

test('interrupted upload retries the same frozen item instead of creating a duplicate', async () => {
  let fail = true;
  const f = fixture({ call: async (path, options) => {
    if (path === '/preferences') return { preferences: options.body || settings };
    if (path === '/intake') return { item: { id: options.body.id, version: 1 } };
    if (options.method === 'PUT' && fail) throw Error('Fixture network interruption');
    return path.endsWith('/photos') ? { version: 2 } : { ok: true };
  } });
  const source = createIntakeSource(f); await source.connect(scope); await source.addPhotos([picture()], source.state.draft.id);
  const id = source.state.draft.id; await source.send();
  assert.equal(source.state.draft.id,id); assert.equal(source.state.draft.frozen,true); const requestId = source.state.draft.photoOrderRequestId;
  fail = false; await source.send();
  assert.deepEqual(f.calls.filter(call => call.path === '/intake').map(call => [call.options.body.id,call.options.body.photoOrderRequestId]), [[id,requestId],[id,requestId]]);
  source.dispose();
});

test('sign-out during local persistence cannot send the old item into a new workspace', { timeout: 2000 }, async () => {
  const f = fixture(), pending = deferred(); let held = false;
  const write = f.drafts.writeDraft; f.drafts.writeDraft = async (key, draft) => { if (draft.frozen && !held) { held = true; await pending.promise; } await write(key,draft); };
  const source = createIntakeSource(f); await source.connect(scope); await source.addPhotos([picture()],source.state.draft.id);
  const sending = source.send(); await new Promise(resolve => setImmediate(resolve)); source.disconnect();
  const loading = source.connect({ ...scope, userId: 'a2000000-0000-0000-0000-000000000002', workspaceId: 'b2000000-0000-0000-0000-000000000002', accessToken: 'other-token' });
  pending.resolve(); await Promise.all([sending,loading]); const newId = source.state.draft.id;
  assert.equal(f.calls.some(call => call.path === '/intake'),false); assert.equal(source.state.draft.id,newId);
  assert.equal(source.state.phase,'ready'); source.dispose();
});

test('form save acknowledgement rejects losing tab categories or chosen fields', async () => {
  const f = fixture({ call: async (path, options) => ({ preferences: options.body ? preferences({}) : settings }) });
  const source = createIntakeSource(f); await source.connect(scope); await source.saveSettings(settings);
  assert.ok(source.state.settingsError.includes('did not retain')); assert.equal(source.state.settings.intake.types.custom[0].category,'Earrings'); source.dispose();
});

test('workflow client keeps credentials in headers and refuses unknown routes', async () => {
  const calls = [], client = createWorkflowClient({ fetch: async (...args) => { calls.push(args); return new Response('{}'); } });
  await assert.rejects(client.call('/intake')); await assert.rejects(client.call('/../admin',scope)); assert.equal(calls.length,0);
  await client.call('/intake',{ ...scope, method:'POST',body:{id:'fixture'} });
  assert.equal(calls[0][0],'/api/merchant/intake'); assert.equal(calls[0][1].headers.Authorization,'Bearer fixture-access'); assert.equal(calls[0][1].credentials,'omit');
});

test('migrated API revalidates membership, preserves the original intake payload and resumes sent items', async () => {
  let member = true, existing = false; const writes = [];
  const api = createApp({ config: { url:'https://fixture.supabase.co',key:'sb_publishable_fixture' }, fetchImpl: async (url,options) => {
    const path = new URL(url).pathname;
    let value = [];
    if (path === '/auth/v1/user') value = {id:userId,email:'fixture@example.test'};
    else if (path === '/rest/v1/workspace_members') value = member ? [{workspace_id:workspaceId,role:'owner'}] : [];
    else if (path === '/rest/v1/inventory_items' && options.method === 'GET') value = existing ? [{id:existing,version:3,status:'researching'}] : [];
    else if (path === '/rest/v1/inventory_items' && options.method === 'POST') { const body=JSON.parse(options.body);writes.push(body);value=[{...body,version:1}]; }
    else if (path === '/rest/v1/mayfaire_preferences') value = [{preferences:settings}];
    else if (path === '/rest/v1/workspace_preferences') value = [{preferences:{defaults:{quantity:'2'}}}];
    return new Response(JSON.stringify(value));
  } });
  api.listen(0,'127.0.0.1');await once(api,'listening');const origin=`http://127.0.0.1:${api.address().port}`;
  const headers = {Authorization:'Bearer fixture-access','X-Workspace-ID':workspaceId,'X-Mayfaire':'1','Content-Type':'application/json'};
  try {
    assert.equal((await fetch(origin+'/api/merchant/preferences',{headers:{'X-Mayfaire':'1'}})).status,401);
    const pref=await fetch(origin+'/api/merchant/preferences',{headers});assert.equal((await pref.json()).preferences.intake.types.custom[0].category,'Earrings');
    const body={id:crypto.randomUUID(),itemType:'custom_earrings',itemTypeLabel:'Earrings',cost:'1.25',weight:'0.25',photoCount:1,notes:'Exact stamp 925'};
    const result=await fetch(origin+'/api/merchant/intake',{method:'POST',headers,body:JSON.stringify(body)});assert.equal(result.status,200);
    assert.equal(writes[0].workspace_id,workspaceId);assert.equal(writes[0].category,'Earrings');assert.equal(writes[0].intake_cost_minor,125);
    existing=body.id;const resumed=await fetch(origin+'/api/merchant/intake',{method:'POST',headers,body:JSON.stringify(body)});assert.equal((await resumed.json()).alreadySent,true);assert.equal(writes.length,1);
    member=false;assert.equal((await fetch(origin+'/api/merchant/intake',{method:'POST',headers,body:JSON.stringify(body)})).status,403);
    assert.equal((await fetch(origin+'/api/merchant/items/'+body.id+'/publish',{method:'POST',headers,body:'{}'})).status,404);
  } finally {await new Promise(resolve=>api.close(resolve));}
});


import {queueGain} from '../dist/merchant/queue-pricing.js';
test('queue gain is over purchase cost before fees and unknown or zero costs have no finite percentage',()=>{assert.equal(queueGain('25.00',500),400);assert.equal(queueGain('2.50',500),-50);assert.equal(queueGain('0',500),-100);for(const cost of [0,null,undefined,-1])assert.equal(queueGain('25.00',cost),null);for(const value of ['', 'bad','1.234'])assert.equal(queueGain(value,500),null);});
