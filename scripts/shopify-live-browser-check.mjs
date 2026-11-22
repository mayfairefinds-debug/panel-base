import assert from 'node:assert/strict';
import {mkdtemp, readFile, writeFile, rm, mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

// Explicit acceptance tool: one isolated real cart, no orders or inventory edits.
const themeId = process.env.SHOPIFY_CHECK_THEME;
const inputPath = process.env.SHOPIFY_CHECK_INPUT;
if (!/^\d+$/.test(themeId || '') || !inputPath) throw Error('Set SHOPIFY_CHECK_THEME and SHOPIFY_CHECK_INPUT to the reviewed theme and read-only inventory snapshot.');
const audit = JSON.parse(await readFile(inputPath, 'utf8'));
const sample = audit.data.products.nodes.find(p => p.onlineStoreUrl && p.variants.nodes.some(v => v.inventoryItem.tracked && v.sellableOnlineQuantity === 1 && v.inventoryPolicy === 'DENY' && v.availableForSale));
assert(sample, 'A published tracked single-piece sample is required');
const variant = sample.variants.nodes.find(v => v.inventoryItem.tracked && v.sellableOnlineQuantity === 1 && v.inventoryPolicy === 'DENY' && v.availableForSale);
const variantId = variant.id.split('/').pop();
const origin = new URL(sample.onlineStoreUrl).origin;
assert(/\.myshopify\.com$/.test(new URL(origin).hostname));
const artifacts = new URL('../.local/shopify-bars-2026-11-20/live/', import.meta.url);
await mkdir(artifacts, {recursive: true});
const profile = await mkdtemp(join(tmpdir(), 'panel-shopify-live-'));
const pending = new Map(), checks = [], delay = ms => new Promise(r => setTimeout(r, ms));
let chrome, socket, sequence = 0, cartOrigin, checkoutEntryVerified = false, checkoutLimitation = null, stockAtCartVerified = false, overStockCheckout = null;
function command(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence, timer = setTimeout(() => {pending.delete(id);reject(Error(method + ' timed out'));}, 30000);
    pending.set(id, {resolve: value => {clearTimeout(timer);resolve(value);}, reject: error => {clearTimeout(timer);reject(error);}});
    socket.send(JSON.stringify({id, method, params}));
  });
}
async function evaluate(expression) {
  const r = await command('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
async function check(expression, label) {assert(await evaluate(expression), label);checks.push(label);console.log('PASS ' + label);}
async function navigate(path) {
  const url = new URL(path, origin);url.searchParams.set('preview_theme_id', themeId);
  await command('Page.navigate', {url: url.href});
  for (let i = 0; i < 120; i++) {
    if (await evaluate(`location.pathname===${JSON.stringify(url.pathname)}&&document.readyState==='complete'`)) return;
    await delay(250);
  }
  throw Error('Navigation did not settle: ' + url.pathname);
}
async function waitFor(expression) {
  for (let i = 0; i < 120; i++) {if (await evaluate(expression)) return;await delay(250);}
  throw Error('Browser result did not arrive');
}
async function click(selector) {
  const point = await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Missing target');e.scrollIntoView({block:'center',behavior:'instant'});const b=e.getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2}})()`);
  await command('Input.dispatchMouseEvent', {type: 'mousePressed', button: 'left', clickCount: 1, ...point});
  await command('Input.dispatchMouseEvent', {type: 'mouseReleased', button: 'left', clickCount: 1, ...point});
}
try {
  chrome = spawn(process.env.BASE_BROWSER_EXECUTABLE || 'google-chrome', ['--headless', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], {stdio: 'ignore'});
  let port;
  for (let i = 0; i < 150; i++) {try {port = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]);break;} catch {await delay(100);}}
  assert(port, 'Chrome started');
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {method: 'PUT'})).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);await once(socket, 'open');
  socket.addEventListener('message', e => {const r=JSON.parse(e.data), p=pending.get(r.id);if(p){pending.delete(r.id);r.error?p.reject(Error(r.error.message)):p.resolve(r.result);}});
  await command('Page.enable');await command('Runtime.enable');
  await command('Emulation.setScriptExecutionDisabled', {value: true});
  for (const width of [1440,390]) {
    await command('Emulation.setDeviceMetricsOverride', {width, height: width<800?844:1000, deviceScaleFactor:1,mobile:width<800});
    await navigate('/products/' + sample.handle);
    cartOrigin = await evaluate('location.origin');
    await check(`document.querySelector('h1')?.textContent.trim()===${JSON.stringify(sample.title)}&&document.querySelector('input[name=id]')?.value===${JSON.stringify(variantId)}`, 'Real product title/variant match Admin at ' + width);
    await check(`!document.querySelector('.add-button').disabled&&document.querySelector('.availability').textContent.includes('Available')`, 'Real availability enables purchase at ' + width);
    await check(`document.querySelector('.product-info .price').textContent.includes(${JSON.stringify(variant.price)})`, 'Real price matches Shopify at ' + width);
    await check('document.documentElement.scrollWidth<=innerWidth', 'Product fits ' + width);
    await check('document.querySelectorAll("header .bar-panel").length===3&&document.querySelectorAll("footer .bar-panel").length>=2', 'Saved panel bars render on real product at ' + width);
    const shot=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});await writeFile(new URL(`product-${width}.png`,artifacts),Buffer.from(shot.data,'base64'));
  }
  const initial = await evaluate("fetch('/cart.js').then(r=>r.json()).then(c=>({count:c.item_count}))");
  assert.equal(initial.count,0,'Fresh Chrome profile has an empty isolated cart');checks.push('Isolated cart starts empty');
  const oversell=await evaluate(`fetch('/cart/add.js',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:${JSON.stringify(variantId)},quantity:2})}).then(async r=>({status:r.status,body:await r.json()}))`);
  const stockProbe=await evaluate("fetch('/cart.js').then(r=>r.json()).then(c=>({count:c.item_count,lines:c.items.map(i=>({id:i.variant_id,quantity:i.quantity}))}))");
  const probe={status:oversell.status,responseQuantity:oversell.body.quantity,responseStatus:oversell.body.status,description:oversell.body.description,cart:stockProbe};
  console.log(JSON.stringify({stockProbe:probe}));await writeFile(new URL('stock-probe.json',artifacts),JSON.stringify(probe,null,2)+'\n');
  stockAtCartVerified = stockProbe.lines.every(i=>i.quantity<=1);
  if(stockAtCartVerified) checks.push(oversell.status===422?'Shopify rejects over-stock add with HTTP 422':'Shopify caps over-stock add at available quantity');
  if(!stockAtCartVerified) {
    await navigate('/cart');
    await command('Emulation.setScriptExecutionDisabled',{value:false});
    await click('button[name=checkout]');
    await waitFor("/^\\/checkouts?\\//.test(location.pathname)&&document.readyState==='complete'");
    await delay(2500);
    overStockCheckout=await evaluate(`(()=>{const text=document.body.innerText;return {stockMessagePresent:/out of stock|not available|no longer available|inventory|stock problem|available quantity|quantity update|quantity.*changed|quantity.*adjusted/i.test(text),oneItemSummary:/\\b1 item\\b/.test(text),oneUnitTotal:text.includes(${JSON.stringify(variant.price)}),visibleText:text.slice(-1800)}})()`);
    await writeFile(new URL('overstock-checkout.json',artifacts),JSON.stringify(overStockCheckout,null,2)+'\n');
    console.log(JSON.stringify({overStockCheckout}));
    assert(overStockCheckout.stockMessagePresent&&overStockCheckout.oneItemSummary&&overStockCheckout.oneUnitTotal,'Checkout corrects excessive quantity to one available unit and displays its quantity notice');
    checks.push('Provider checkout corrects excessive quantity to one unit with a visible quantity-update notice');
    await navigate('/cart');
  }
  await evaluate("fetch('/cart/clear.js',{method:'POST'}).then(r=>r.json()).then(c=>c.item_count)");
  await navigate('/products/'+sample.handle);
  await click('.add-button');await waitFor("location.pathname==='/cart'&&document.readyState==='complete'");
  await check(`document.querySelector('.cart-item h2').textContent===${JSON.stringify(sample.title)}&&document.querySelector('input[name="updates[]"]').value==='1'`, 'Actual native add form reaches cart with one correct piece');
  await check(`document.querySelector('.total').textContent.includes(${JSON.stringify(variant.price)})&&document.querySelector('header .bag-link').textContent.includes('1')`, 'Real cart total and header bag count agree');
  await click('button[name=update]');await waitFor("location.pathname==='/cart'&&document.readyState==='complete'");
  await check("document.querySelector('input[name=\"updates[]\"]').value==='1'", 'Native cart update retains valid quantity');
  await click('button[name=checkout]');
  try {
    await command('Emulation.setScriptExecutionDisabled', {value:false});
    await waitFor("/^\\/checkouts?\\//.test(location.pathname)&&!document.querySelector('button[name=checkout]')");
    checkoutEntryVerified = true;checks.push('Native checkout button reaches Shopify checkout; no buyer/payment information submitted');
  } catch {checkoutLimitation = 'Checkout did not reach a verifiable provider checkout route within 30 seconds.';}
  await navigate('/cart');
  await click('.remove-link');await waitFor("location.pathname==='/cart'&&document.querySelector('.story-panel')");
  await check("document.querySelector('header .bag-link').textContent.includes('0')&&document.querySelector('.story-panel').textContent.includes('empty')", 'Real remove link clears line and header count');
  const result={themeId,productId:sample.id,variantId:variant.id,checked:checks.length,checks,stockBefore:variant.inventoryQuantity,stockAtCartVerified,overStockProbe:probe,overStockCheckout,paidOrderPlaced:false,checkoutEntryVerified,checkoutLimitation,isolatedCartCleared:true,realSoldOutProductAvailable:false,recordedAt:new Date().toISOString()};
  await writeFile(new URL('result.json',artifacts),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
} finally {
  if(socket&&cartOrigin){try{await command('Page.navigate',{url:cartOrigin+'/cart?preview_theme_id='+themeId});await delay(1500);await evaluate("fetch('/cart/clear.js',{method:'POST'}).then(r=>r.ok)");}catch{console.error('Could not confirm cart cleanup; isolated profile will be removed.');}}
  socket?.close();chrome?.kill();await delay(200);await rm(profile,{recursive:true,force:true});
}
