import { createMerchantWorkspace } from './workspace.js';
const results = document.querySelector('#results'), host = document.querySelector('#fixture');
let passed = 0, failed = 0;
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const tick = () => new Promise(resolve => setTimeout(resolve, 20));
async function check(name, run) {
  try { await run(); results.append(Object.assign(document.createElement('li'), { textContent: `PASS ${name}` })); passed++; }
  catch (error) { results.append(Object.assign(document.createElement('li'), { textContent: `FAIL ${name}: ${error.message}` })); failed++; }
}
const A = '10000000-0000-0000-0000-000000000001', B = '10000000-0000-0000-0000-000000000002';
const item = (id, title, currencyCode = 'USD', approvedPriceMinor = 0) => ({ id, title, sku: null, status: 'draft', quantity: 1, currencyCode, approvedPriceMinor, suggestedPriceMinor: null, intakeCostMinor: 123, updatedAt: '2026-11-12T12:00:00Z', version: 1, archivedAt: null });
const calls = [], network = { signIn: null, signUp: null, list: null, photoList: null, photoGet: null, failSignOut: false, workspaces: [{ id: A, name: 'Fixture A' }, { id: B, name: 'Fixture B' }] };
const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 360;
const context = canvas.getContext('2d'); context.fillStyle = '#a9d6ef'; context.fillRect(0, 0, 640, 360);
context.fillStyle = '#163247'; context.font = '28px system-ui'; context.fillText('Labeled photo fixture', 130, 180);
const photoBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
const photoRepository = {
  async list(options) { calls.push({ type: 'photos', item: options.itemId }); return network.photoList ? network.photoList(options) : { photos: [{ id: 'photo-one', filename: '<Original>.png', aiPath: 'fixture-ai', uploadStatus: 'uploaded', removedAt: null }], nextOffset: null }; },
  async get(options) { calls.push({ type: 'photo', variant: options.variant }); return network.photoGet ? network.photoGet(options) : photoBlob; },
};
const auth = {
  async signUp() { calls.push({ type: 'signup' }); return network.signUp ? network.signUp() : { needsConfirmation: true }; },
  async signIn(input) { calls.push({ type: 'signin' }); return network.signIn ? network.signIn(input) : { accessToken: 'fixture-access', expiresAt: Date.now() + 60000, user: { id: A, email: 'fixture@example.test' } }; },
  async signOut() { calls.push({ type: 'signout' }); if (network.failSignOut) throw new Error('Fixture outage'); },
};
const reader = { async read() { calls.push({ type: 'workspaces' }); return network.workspaces; } };
const repository = { async list(options) { calls.push({ type: 'inventory', workspace: options.workspaceId }); return network.list ? network.list(options) : { items: [item('one', '<img src=x onerror=alert(1)>'), item('two', 'Fixture yen', 'JPY', 123), item('three', 'Fixture dinar', 'KWD', 1234)], nextOffset: null }; } };
const app = createMerchantWorkspace({panelSettings:{read:()=>null,write(){}}, auth, reader, repository, photoRepository }); host.append(app); app.mount();
const form = () => app.querySelector('form');
const button = name => [...app.querySelectorAll('button')].find(node => node.textContent === name);
async function login() { const f = form(); f.elements.email.value = 'fixture@example.test'; f.elements.password.value = 'fixture-password'; f.requestSubmit(); await tick(); }
function choose(value) { const picker = app.querySelector('select[aria-label="Business workspace"]'); picker.value = value; picker.dispatchEvent(new Event('change', { bubbles: true })); }
const beforeStorage = { local: JSON.stringify(localStorage), session: JSON.stringify(sessionStorage) };

const onlyLoginVisible = () => [...app.querySelectorAll(':scope > base-panel')].filter(panel => !panel.hidden).every(panel => panel.id === 'merchant-account') && !app.querySelector('#merchant-account').hidden;
await check('mount shows only login and makes no sign-in or data requests', async () => { assert(!calls.length, 'Unexpected request'); assert(app.querySelector('input[type=password]'), 'Missing native password'); assert(onlyLoginVisible(), 'Workspace panels visible while signed out'); });
await check('signed-out login is horizontally centered and slightly above the middle',async()=>{await tick();const bounds=app.querySelector('#merchant-account').getBoundingClientRect(),owner=app.getBoundingClientRect();assert(Math.abs(bounds.left+bounds.width/2-owner.left-owner.width/2)<2,'Login is not horizontally centered');assert(Math.abs(bounds.top+bounds.height/2-owner.top-owner.height/2+parseFloat(getComputedStyle(app).paddingBottom)/2)<2,'Login is not positioned above center');assert(bounds.left>=owner.left+15&&bounds.right<=owner.right-15&&bounds.top>=owner.top+15&&bounds.bottom<=owner.bottom-15,'Login exceeds workspace gutters');});
await check('native validation prevents empty sign-in', async () => { form().requestSubmit(); await tick(); assert(!calls.length, 'Invalid form was submitted'); });
await check('minimal account creation requires confirmation without granting inventory access', async () => {
  button('Create account').click(); assert(form().elements.password.autocomplete === 'new-password', 'Wrong password semantics');
  await login(); assert(!form().hidden && form().elements.password.value === '', 'Password or sign-up form retained');
  assert(app.textContent.includes('Check your email') && !calls.some(call => call.type === 'workspaces'), 'Signup granted access');
  assert(form().querySelectorAll('input').length === 2, 'Extra personal fields added');
});
await check('canceling account creation reports an uncertain remote outcome and rejects late completion', async () => {
  let finish; network.signUp = () => new Promise(resolve => finish = resolve);
  button('Create account').click(); await login(); button('Cancel').click();
  finish({ needsConfirmation: true }); await tick();
  assert(app.textContent.includes('may already have completed') && !form().hidden, 'Cancellation claimed rollback or accepted late result');
  button('Back to sign in').click(); network.signUp = null;
});
await check('sign-in clears password and lists only authorized workspaces', async () => { await login(); assert(form().elements.password.value === '', 'Password retained'); assert(form().hidden, 'Form did not close'); assert(!app.querySelector('#merchant-navigation').hidden && !app.querySelector('#merchant-inventory').hidden, 'Workspace did not return after sign-in'); assert(!calls.some(call => call.type === 'inventory'), 'Multiple workspaces auto-selected'); });
await check('workspace selection loads Base table and treats item titles as text', async () => { choose(A); await tick(); assert(app.querySelector('#merchant-account').hidden,'Account stayed open after workspace selection');button('Account').click();assert(!app.querySelector('#merchant-account').hidden,'Account cannot reopen');app.querySelector('#merchant-account').close(); assert(app.querySelector('[data-ui=table]'), 'No table'); assert(!app.querySelector('[data-merchant] img[src=x]'), 'Markup evaluated'); assert(app.textContent.includes('<img src=x'), 'Original title lost'); });
await check('selected item displays a private blob image with original and AI versions labelled', async () => {
  const img = app.querySelector('[data-merchant=photos] img');
  assert(img?.src.startsWith('blob:'), 'Image URL exposes provider path or credentials');
  img.scrollIntoView({block:'center'});
  await Promise.race([img.decode(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Requested fixture image did not decode')),3000))]); assert(img.naturalWidth === 640, 'Raster did not decode');
  assert(app.textContent.includes('Original · <Original>.png') && !app.querySelector('original'), 'Filename was not plain text');
  const variant = app.querySelector('select[aria-label="Photo version"]'); variant.value = 'ai'; variant.dispatchEvent(new Event('change')); await tick();
  assert(app.textContent.includes('AI version ·') && calls.at(-1).variant === 'ai', 'AI version did not load');
  variant.value = 'original'; variant.dispatchEvent(new Event('change')); await tick();
});
if (new URLSearchParams(location.search).has('photo-preview')) {
  document.documentElement.dataset.photoPreviewReady = 'true';
  // Development runner captures and exercises this mounted fixture, then resumes.
  for (let attempt = 0; attempt < 300 && !document.documentElement.dataset.photoPreviewContinue; attempt++) await tick();
}
await check('photo selection clears earlier bytes and rejects a late file response', async () => {
  let finish; network.photoGet = () => new Promise(resolve => finish = resolve);
  const picker = app.querySelector('select[aria-label="Inspect item"]'); picker.value = 'two'; picker.dispatchEvent(new Event('change')); await tick();
  assert(!app.querySelector('[data-merchant=photos] img'), 'Old image remained while loading');
  network.photoGet = null; picker.value = 'three'; picker.dispatchEvent(new Event('change')); await tick();
  const currentURL = app.querySelector('[data-merchant=photos] img')?.src;
  finish(photoBlob); await tick(); assert(app.querySelector('[data-merchant=photos] img')?.src === currentURL, 'Late image replaced current item');
  picker.value = 'one'; picker.dispatchEvent(new Event('change')); await tick();
});
await check('photo empty/error states do not hide inventory and retry is explicit', async () => {
  network.photoList = async () => ({ photos: [], nextOffset: null });
  const picker = app.querySelector('select[aria-label="Inspect item"]'); picker.value = 'two'; picker.dispatchEvent(new Event('change')); await tick();
  assert(app.textContent.includes('No photos attached') && app.querySelector('[data-ui=table]'), 'Missing empty state');
  network.photoList = null; network.photoGet = async () => { throw new Error('PRIVATE STORAGE ERROR'); };
  button('Reload photos').click(); await tick();
  assert(app.textContent.includes('Photo could not be loaded') && !app.textContent.includes('PRIVATE STORAGE ERROR'), 'Unsafe photo error');
  network.photoGet = null; button('Reload photo').click(); await tick(); assert(app.querySelector('[data-merchant=photos] img'), 'Explicit retry did not recover');
  picker.value = 'one'; picker.dispatchEvent(new Event('change')); await tick();
});
await check('native table filter and details format zero, missing and different minor units', async () => {
  assert(app.textContent.includes('$0.00'), 'Zero price missing');
  const picker = app.querySelector('select[aria-label="Inspect item"]');
  picker.value = 'two'; picker.dispatchEvent(new Event('change')); assert(app.textContent.includes('123'), 'JPY amount lost');
  picker.value = 'three'; picker.dispatchEvent(new Event('change')); assert(app.textContent.includes('1.234'), 'Three-decimal currency misformatted');
  const search = app.querySelector('input[type=search]'); search.value = 'Fixture yen'; search.dispatchEvent(new Event('input'));
  assert(app.querySelectorAll('tbody tr').length === 1, 'Filter did not apply');
});
await check('panel move, minimize, dock and reopen retain the same search node', async () => {
  const panel = app.querySelector('#merchant-inventory'), search = panel.querySelector('input[type=search]');
  const img = panel.querySelector('[data-merchant=photos] img');
  panel.minimize(); panel.restore(); panel.dock('left'); panel.toggle(); panel.dock('floating'); panel.close(); button('Inventory').click();
  assert(panel.querySelector('input[type=search]') === search, 'Search was remounted'); assert(search.value === 'Fixture yen', 'Filter lost');
  assert(panel.querySelector('[data-merchant=photos] img') === img, 'Photo was remounted');
});
await check('workspace switch clears rows and ignores previous late response', async () => {
  let finish;
  network.list = options => options.workspaceId === A ? new Promise(resolve => finish = resolve) : Promise.resolve({ items: [item('B', 'Workspace B private fixture')], nextOffset: null });
  choose(A); assert(!app.textContent.includes('Fixture yen'), 'Old records stayed visible'); choose(B); await tick();
  finish({ items: [item('A', 'OLD WORKSPACE PRIVATE')], nextOffset: null }); await tick();
  assert(app.textContent.includes('Workspace B private fixture') && !app.textContent.includes('OLD WORKSPACE PRIVATE'), 'Stale response won');
});
await check('sign-out clears private rows before remote revocation completes', async () => {
  const objectURL = app.querySelector('[data-merchant=photos] img')?.src;
  network.failSignOut = true; button('Sign out').click(); assert(!app.textContent.includes('Workspace B private fixture') && !app.querySelector('[data-merchant=photos] img'), 'Private data remained'); await tick();
  if (objectURL) { let revoked = false; try { await fetch(objectURL); } catch { revoked = true; } assert(revoked, 'Photo URL not revoked'); }
  assert(!form().hidden && app.textContent.includes('could not confirm'), 'Remote failure was hidden');
  assert(onlyLoginVisible(), 'Workspace panels remained after sign-out');assert(app.hasAttribute('data-signed-out'),'Sign-out did not restore centered presentation');
});
await check('canceled sign-in ignores late authentication completion', async () => {
  let finish; network.signIn = () => new Promise(resolve => finish = resolve);
  await login(); button('Cancel').click(); finish({ accessToken: 'late', expiresAt: Date.now() + 60000, user: { id: A, email: 'LATE PRIVATE EMAIL' } }); await tick();
  assert(!form().hidden && !app.textContent.includes('LATE PRIVATE EMAIL'), 'Late sign-in restored access'); network.signIn = null;
  assert(onlyLoginVisible(), 'Canceled sign-in exposed workspace panels');
});
await check('a real empty membership response is separate from an empty inventory', async () => {
  network.workspaces = []; await login(); assert(app.textContent.includes('Create your business workspace'), 'Missing membership state'); button('Sign out').click(); await tick();
});
await check('empty, loading and failed inventory states use existing Base surfaces', async () => {
  network.failSignOut = false; network.workspaces = [{ id: A, name: 'Fixture A' }];
  network.list = async () => ({ items: [], nextOffset: null }); await login(); assert(app.textContent.includes('No inventory in this workspace'), 'Empty state missing');
  network.list = async () => { throw new Error('PRIVATE PROVIDER DETAILS'); }; button('Refresh').click(); await tick();
  assert(app.textContent.includes('Inventory could not be loaded') && !app.textContent.includes('PRIVATE PROVIDER DETAILS'), 'Unsafe error');
  button('Sign out').click(); await tick();
});
await check('expiry clears signed-in identity and inventory', async () => {
  network.signIn = async () => ({ accessToken: 'short-lived', expiresAt: Date.now() + 50, user: { id: A, email: 'fixture@example.test' } });
  await login(); await new Promise(resolve => setTimeout(resolve, 80));
  assert(!form().hidden && app.textContent.includes('session expired'), 'Expired session remained active');
  assert(onlyLoginVisible(), 'Expired session exposed workspace panels');
});
await check('session and private inventory never enter browser persistence', async () => {
  assert(JSON.stringify(localStorage) === beforeStorage.local && JSON.stringify(sessionStorage) === beforeStorage.session, 'Storage changed');
});
await check('narrow page has no horizontal overflow or bar overlap', async () => {
  await tick(); assert(document.documentElement.scrollWidth <= innerWidth + 1, 'Horizontal overflow');
  const account = app.querySelector('#merchant-account'), navigation = app.querySelector('#merchant-navigation');
  if (account.getAttribute('layout') === 'stack') assert(account.getBoundingClientRect().top >= navigation.getBoundingClientRect().bottom - 1, 'Account overlaps navigation');
});
await check('disposal removes surfaces and private state', async () => { app.dispose(); assert(!app.childElementCount, 'Disposed content retained'); });
document.title = `${failed ? 'FAIL' : 'PASS'} Merchant’s Square: ${passed} passed, ${failed} failed`;
document.documentElement.dataset.checksDone = 'true';
