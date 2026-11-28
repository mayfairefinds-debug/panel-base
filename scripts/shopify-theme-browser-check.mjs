import {mkdtemp, readFile, writeFile, rm, mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {fixturePreview} from './shopify/fixture-preview.mjs';

const preview = await fixturePreview(), profile = await mkdtemp(join(tmpdir(), 'panel-theme-chrome-'));
const artifacts = new URL('../.local/browser/shopify-theme/', import.meta.url);
await mkdir(artifacts, {recursive: true});
let chrome, socket, sequence = 0, checks = 0;
const pending = new Map(), delay = ms => new Promise(r => setTimeout(r, ms));
function command(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence, timer = setTimeout(() => {pending.delete(id); reject(Error(method + ' timed out'));}, 20000);
    pending.set(id, {resolve: result => {clearTimeout(timer); resolve(result);}, reject: error => {clearTimeout(timer); reject(error);}});
    socket.send(JSON.stringify({id, method, params}));
  });
}
async function evaluate(expression) {
  const result = await command('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function check(expression, message) {assert(await evaluate(expression), message + ' ' + JSON.stringify(await evaluate('({path:location.href,body:document.body.innerText.slice(0,1600),active:document.activeElement?.outerHTML.slice(0,500)})'))); checks++;}
async function settled(path) {
  for (let i = 0; i < 100; i++) {
    if (await evaluate(`location.pathname===${JSON.stringify(path)}&&document.readyState==='complete'`)) return;
    await delay(50);
  }
  throw Error('Page did not settle: ' + path + ' ' + await evaluate('location.href'));
}
async function navigate(path) {await command('Page.navigate', {url: origin + path}); await settled(path.split('?')[0]); await delay(100);}
async function click(selector) {
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`);
  // Native option links restore a fragment scroll after navigation; measure after it settles.
  await delay(120);
  const point = await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)throw Error('Missing target');const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2,hit=document.elementFromPoint(x,y);if(!el.contains(hit))throw Error('Target obscured: '+${JSON.stringify(selector)}+' by '+hit?.outerHTML.slice(0,300));return{x,y};})()`);
  await command('Input.dispatchMouseEvent', {type: 'mousePressed', button: 'left', clickCount: 1, ...point});
  await command('Input.dispatchMouseEvent', {type: 'mouseReleased', button: 'left', clickCount: 1, ...point});
  await delay(150);
}
async function waitFor(expression) {
  for(let i=0;i<100;i++){if(await evaluate(expression))return;await delay(50);}
  throw Error('Expected browser state: '+expression);
}
async function fill(selector, text) {
  await click(selector);
  await command('Input.dispatchKeyEvent',{type:'keyDown',key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2});
  await command('Input.dispatchKeyEvent',{type:'keyUp',key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2});
  await command('Input.insertText',{text});
}
let origin;
try {
  preview.server.listen(0, '127.0.0.1'); await once(preview.server, 'listening'); origin = `http://127.0.0.1:${preview.server.address().port}`;
  chrome = spawn(process.env.BASE_BROWSER_EXECUTABLE || 'google-chrome', ['--headless', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], {stdio: 'ignore'});
  let port;
  for (let i = 0; i < 150; i++) {try {port = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); break;} catch {await delay(100);}}
  assert(port, 'Chrome started');
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {method: 'PUT'})).json();
  socket = new WebSocket(target.webSocketDebuggerUrl); await once(socket, 'open');
  socket.addEventListener('message', event => {const result = JSON.parse(event.data), request = pending.get(result.id); if (request) {pending.delete(result.id); result.error ? request.reject(Error(result.error.message)) : request.resolve(result.result);}});
  await command('Page.enable'); await command('Runtime.enable');await command('Page.bringToFront');
  await command('Emulation.setScriptExecutionDisabled', {value: true});
  for (const width of [1440, 390, 320]) {
    await fetch(origin + '/__fixture/reset');
    await command('Emulation.setDeviceMetricsOverride', {width, height: width < 800 ? 844 : 1000, deviceScaleFactor: 1, mobile: width < 800});
    await navigate('/');
    await check('document.querySelectorAll("h1").length===1&&document.querySelectorAll(".layout-panel-products .product-card").length===4', 'Rendered home and collection');
    await check('document.documentElement.scrollWidth<=innerWidth', 'Home viewport fits ' + width);
    await check('document.querySelectorAll("[data-hero-slide]").length===3&&!document.querySelector("storefront-hero").hasAttribute("data-enhanced")', 'No-script carousel keeps all three slides accessible');
    await click('[data-to="1"]');
    await check('location.hash.includes("second")&&Math.abs(document.querySelector("[data-hero-track]").scrollLeft-document.querySelector("[data-hero-track]").clientWidth)<3', 'Native slide link scrolls the carousel without script');
    await navigate('/?chapters=1');await click('#Story-chapters summary');
    await check('document.querySelector("#Story-chapters .story-chapter").open&&document.querySelector("#Story-chapters .story-chapter .rte").textContent.includes("materials")&&document.documentElement.scrollWidth<=innerWidth', 'Story chapters open natively and fit viewport');
    await navigate('/');
    await check('document.querySelectorAll("header .bar-panel").length===3&&document.querySelectorAll("footer .bar-panel").length===3', 'Header/footer render editable panel blocks');
    await check(`(()=>{const [a,b]=[...document.querySelectorAll('header .bar-panel')].map(e=>e.getBoundingClientRect());return ${width >= 800 ? 'Math.abs(a.top-b.top)<1' : 'b.top>=a.bottom'};})()`, 'Header row and responsive stack');
    await navigate('/?bars=column');
    await check("['header','footer'].every(s=>{const [a,b]=[...document.querySelectorAll(s+' .bar-panel')].map(e=>e.getBoundingClientRect());return b.top>=a.bottom&&Math.abs(a.width-b.width)<1;})", 'Both bars support column layout');
    await navigate('/?bars=reordered');
    await check('!!document.querySelector("header .bar-panel:first-child .bag-link")&&!!document.querySelector("footer .bar-panel:last-child .brand")', 'Bar block reorder changes rendered source order');
    await navigate('/?bars=text');
    await check('document.querySelectorAll(".bar-panel--text").length===3&&document.querySelector("header .bar-panel--text").textContent.includes("Editable fixture message")&&document.documentElement.scrollWidth<=innerWidth', 'Bar content selection renders merchant text and fits');
    await navigate('/?bars=fallback');
    await check('!!document.querySelector("header .brand")&&!!document.querySelector("header .bag-link")&&!!document.querySelector("footer .bar-footer-menu")', 'Older sections without blocks retain brand/navigation/shopping links');
    await navigate('/');
    await check(`(()=>{const [a,b]=[...document.querySelectorAll('.layout-panel')].map(e=>e.getBoundingClientRect());return ${width >= 800 ? 'Math.abs(a.top-b.top)<1&&Math.abs(a.width/b.width-2)<.05' : 'b.top>=a.bottom&&Math.abs(a.width-b.width)<1'};})()`, 'Panel row widths or phone stack');
    await navigate('/?panels=column');
    await check("(()=>{const [a,b]=[...document.querySelectorAll('.layout-panel')].map(e=>e.getBoundingClientRect());return b.top>=a.bottom&&Math.abs(a.width-b.width)<1;})()", 'Column layout stacks in source order');
    await navigate('/?panels=catalog');
    await check('document.querySelectorAll(".layout-panel-products .product-card").length===4&&document.querySelector(".layout-panel-body>.text-link").getAttribute("href")==="/collections/all"', 'Explicit all-products content uses Shopify catalog and collection link');
    await navigate('/?panels=media');
    await check('!!document.querySelector(".layout-panel-image")&&document.querySelectorAll(".layout-panel .product-card").length===1&&document.documentElement.scrollWidth<=innerWidth', 'Image and product content choices fit');
    await click('.layout-panel .product-card .card-copy a');await settled('/products/piece-0');
    await check('document.querySelector("input[name=id]").value==="11"', 'Panel product links to actual product form');
    await navigate('/?panels=empty');
    await check('document.querySelectorAll(".layout-panel .product-card").length===0&&document.querySelector(".layout-panel-products").textContent.includes("Nothing")', 'Unselected collection is an honest empty state');
    await check("[...document.querySelectorAll('.layout-panel')].every(p=>p.getBoundingClientRect().height<=p.querySelector('.panel-caption').getBoundingClientRect().height+p.querySelector('.layout-panel-body').getBoundingClientRect().height+4)", 'Panels keep natural height without empty flex space');
    await navigate('/?panels=four');
    await check('document.querySelectorAll(".layout-panel").length===4&&document.documentElement.scrollWidth<=innerWidth', 'Four panels fit without page overflow');
    await navigate('/');
    await check('document.querySelector("link[rel=canonical]").href==="https://fixture.example/"&&document.querySelector("meta[property=\\"og:title\\"]").content===document.title.split(" — ")[0]', 'Server-rendered canonical and social metadata');
    await navigate('/?nav=hamburger');
    await check('getComputedStyle(document.querySelector("header .desktop-nav")).display==="none"&&getComputedStyle(document.querySelector("header .mobile-nav")).display!=="none"', 'Always-hamburger mode at every viewport');
    await click('header .mobile-nav summary');
    await check('document.querySelector("header .mobile-nav").open&&document.querySelectorAll("header .hamburger-links a").length===3', 'Hamburger opens real page links');
    await click('header .mobile-nav summary');
    await check('!document.querySelector("header .mobile-nav").open', 'Hamburger closes without JavaScript');
    await navigate('/?nav=links');
    await check('getComputedStyle(document.querySelector("header .desktop-nav")).display==="flex"&&getComputedStyle(document.querySelector("header .mobile-nav")).display==="none"&&document.documentElement.scrollWidth<=innerWidth', 'Always-links mode wraps on phones');
    for (const align of ['right','center']) {
      await navigate('/?nav='+align);
      await check(`(()=>{const s=document.querySelector('header .mobile-nav summary').getBoundingClientRect(),p=document.querySelector('header .mobile-nav').getBoundingClientRect();return ${align==='right'?'Math.abs(s.right-p.right)<2':'Math.abs((s.left+s.right)-(p.left+p.right))<2'};})()`, 'Hamburger alignment '+align);
    }
    await navigate('/?nav=icon');
    await check('getComputedStyle(document.querySelector("header .hamburger-label")).display==="none"&&document.querySelector("header .mobile-nav summary").getAttribute("aria-label")==="Menu"&&document.querySelector("header .mobile-nav summary").getBoundingClientRect().width>=44', 'Icon-only hamburger keeps accessible label and touch target');
    await navigate('/?nav=label');
    await check('getComputedStyle(document.querySelector("header .hamburger-icon")).display==="none"', 'Label-only hamburger style');
    await navigate('/?nav=pill');
    await check('getComputedStyle(document.querySelector("header .mobile-nav summary")).borderRadius==="999px"', 'Pill hamburger appearance');
    await navigate('/?nav=outline');
    await check('getComputedStyle(document.querySelector("header .mobile-nav summary")).borderTopColor!=="rgba(0, 0, 0, 0)"', 'Outlined hamburger appearance');
    await navigate('/?nav=grid');await click('header .mobile-nav summary');
    await check('getComputedStyle(document.querySelector("header .hamburger-links")).display==="grid"&&document.documentElement.scrollWidth<=innerWidth', 'Opened hamburger grid fits viewport');
    await navigate('/');
    await check('!!document.querySelector("meta[name=fixture-only]")', 'Preview is labeled as fixture');
    if (width < 800) {await click('.mobile-nav summary');await check('document.querySelector(".mobile-nav").open', 'Native phone menu opens');await click('.mobile-nav a');} else await click('.desktop-nav a');
    await settled('/collections/all');
    await check('document.querySelectorAll(".product-card").length===4&&document.documentElement.scrollWidth<=innerWidth', 'Collection cards and phone fit');
    await click('.catalog-controls summary');await check('document.querySelector(".catalog-controls").open', 'Native filters disclosure');
    await click('.catalog-controls button');await settled('/collections/all');
    await check('new URL(location.href).searchParams.get("sort_by")==="title-ascending"', 'Sort submitted as native GET');
    await click('.product-card a');await settled('/products/piece-0');
    await check('document.querySelector("h1").textContent==="River stone pendant"&&document.querySelector("form[action=\\"/cart/add\\"] input[name=id]").value==="11"', 'Selected product and actual variant ID');
    await check('document.documentElement.scrollWidth<=innerWidth&&document.querySelector("script[type=\\"application/ld+json\\"]")', 'Product layout and structured data');
    await click('.option-value:nth-child(2)');await waitFor('location.search.includes("option_values=102")&&document.readyState==="complete"');
    await check('document.querySelector(".add-button").disabled&&document.querySelector(".availability").textContent.includes("Sold out")', 'Sold out selection disables purchase');
    await click('.option-value:nth-child(3)');await waitFor('location.search.includes("option_values=999")&&document.readyState==="complete"');
    await check('document.querySelector(".add-button").disabled&&document.querySelector(".availability").textContent.includes("combination")', 'Impossible combination disables purchase');
    await click('.option-value:first-child');await waitFor('location.search.includes("option_values=101")&&document.readyState==="complete"');
    await check('!document.querySelector(".add-button").disabled&&document.querySelector("input[name=id]").value==="11"', 'Available option restores correct variant');
    await click('.add-button');await settled('/cart');
    await check('document.querySelector(".cart-item h2").textContent==="River stone pendant"&&document.querySelector(".total").textContent.includes("19.00")', 'Native add form reaches fixture cart');
    await check('document.querySelector("header .bag-link").textContent.includes("1")', 'Header bag count follows authoritative cart');
    await check('document.documentElement.scrollWidth<=innerWidth', 'Cart fits viewport ' + width);
    const addRequest = (await (await fetch(origin + '/__fixture/requests')).json()).find(r => r.path === '/cart/add');
    assert(addRequest.fields.some(([k, v]) => k === 'id' && v === '11'));checks++;
    await click('input[name="updates[]"]');await command('Input.dispatchKeyEvent', {type: 'keyDown', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2});await command('Input.dispatchKeyEvent', {type: 'keyUp', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2});await command('Input.insertText', {text: '2'});
    await click('button[name=update]');await settled('/cart');
    await check('document.querySelector(".total").textContent.includes("38.00")&&document.querySelector("input[name=\\"updates[]\\"]").value==="2"', 'Native quantity update and line total');
    const screenshot = await command('Page.captureScreenshot', {format: 'png', captureBeyondViewport: true});await writeFile(new URL(`cart-${width}.png`, artifacts), Buffer.from(screenshot.data, 'base64'));
    await click('button[name=checkout]');await settled('/checkout-fixture');
    await check('document.querySelector("h1").textContent==="Fixture checkout entry"', 'Checkout entry form intent reaches fixture');
    await navigate('/cart');await click('.remove-link');await settled('/cart');
    await check('document.querySelector(".story-panel").textContent.includes("empty")', 'Remove reaches empty cart');
    await navigate('/search?q=pendant');await check('document.querySelectorAll(".product-card").length===4&&document.querySelector("meta[name=robots]").content==="noindex,follow"', 'Native search result rendering and indexing rule');
    await navigate('/pages/contact');await click('button');
    await check('document.querySelector("input[type=email]").validity.valueMissing', 'Contact native required validation');
    await navigate('/?theme=graphite');await check('document.documentElement.scrollWidth<=innerWidth&&getComputedStyle(document.body).backgroundColor==="rgb(18, 23, 25)"', 'Dark token preset and viewport');
    await navigate('/');
    await command('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]});
    await check('getComputedStyle(document.documentElement).scrollBehavior==="auto"', 'Reduced motion');
    const home = await command('Page.captureScreenshot', {format: 'png', captureBeyondViewport: true});await writeFile(new URL(`home-${width}.png`, artifacts), Buffer.from(home.data, 'base64'));
  }
  await command('Emulation.setScriptExecutionDisabled', {value: false});
  for (const width of [1440, 390, 320]) {
    await command('Emulation.setDeviceMetricsOverride', {width, height: width < 800 ? 844 : 1000, deviceScaleFactor: 1, mobile: width < 800});
    await command('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]});
    await navigate('/');
    await check('document.querySelector("storefront-hero").dataset.current==="0"&&document.querySelectorAll("[data-hero-slide]:not([hidden])").length===1&&document.querySelector("[data-hero-slide][hidden]").inert', 'Carousel upgrades with inactive slide hidden and inert');
    await click('[data-step="1"]');
    await check('document.querySelector("storefront-hero").dataset.current==="1"&&document.querySelector("[data-to=\\"1\\"]").getAttribute("aria-current")==="true"&&!location.hash&&document.querySelector("[data-hero-status]").textContent==="Slide 2 of 3"', 'Next updates slide, selector and announcement without hash navigation');
    await check('[...document.querySelectorAll("[data-hero-slide]")].every(s=>!s.getAnimations().length)', 'Reduced motion makes no animations');
    await click('[data-step="1"]');
    await check('document.querySelector("storefront-hero").dataset.current==="2"', 'Next reaches third slide');
    await click('[data-step="1"]');
    await check('document.querySelector("storefront-hero").dataset.current==="0"', 'Next wraps to first slide');
    await click('[data-step="-1"]');
    await check('document.querySelector("storefront-hero").dataset.current==="2"', 'Previous wraps to final slide');
    await click('[data-to="0"]');
    await evaluate('document.querySelector("[data-hero-track]").focus()');
    for (const [key, expected] of [['End', '2'], ['Home', '0'], ['ArrowLeft', '2'], ['ArrowRight', '0']]) {
      await command('Input.dispatchKeyEvent', {type: 'keyDown', key});
      await check(`document.querySelector('storefront-hero').dataset.current===${JSON.stringify(expected)}`, 'Focused carousel keyboard '+key);
    }
    await command('Emulation.setTouchEmulationEnabled', {enabled: true});
    const point = await evaluate('(()=>{const el=document.querySelector("[data-hero-slide]:not([hidden]) .hero-image");el.scrollIntoView({block:"center",behavior:"instant"});const b=el.getBoundingClientRect();return {x:b.x+b.width*.75,y:b.y+Math.min(b.height/2,150)}})()');
    await command('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [point]});
    await command('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: point.x-100, y: point.y+3}]});
    await command('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
    await delay(150);
    await check('document.querySelector("storefront-hero").dataset.current==="1"', 'Horizontal touch swipe changes slide');
    await command('Emulation.setTouchEmulationEnabled', {enabled: false});
    await evaluate('document.querySelector("[data-hero-slide]").dispatchEvent(new CustomEvent("shopify:block:select",{bubbles:true}))');
    await check('document.querySelector("storefront-hero").dataset.current==="0"', 'Theme editor block selection reveals the chosen slide');
    await evaluate('(()=>{const hero=document.querySelector("storefront-hero"),parent=hero.parentNode;hero.remove();if(hero.querySelector("[hidden]"))throw Error("Stale hidden slides");parent.append(hero)})()');
    await click('[data-step="1"]');
    await check('document.querySelector("storefront-hero").dataset.current==="1"&&document.documentElement.scrollWidth<=innerWidth', 'Reconnect cleans listeners and keeps one navigation action');
    const shot = await command('Page.captureScreenshot', {format: 'png', captureBeyondViewport: true});
    await writeFile(new URL(`carousel-${width}.png`, artifacts), Buffer.from(shot.data, 'base64'));
  }

  for (const width of [1440,390,320]) {
    await command('Emulation.setDeviceMetricsOverride',{width,height:width<800?844:1000,deviceScaleFactor:1,mobile:width<800});
    await navigate('/products/piece-0?gift=1&taxes=1');
    await check('document.querySelectorAll(".product-block").length===6&&document.querySelector("[data-fixture-express]")&&document.querySelector("[data-fixture-terms]")','Product blocks and provider payment insertion points '+width);
    await check('document.querySelector(".unit-price").textContent.includes("100g")&&[...document.querySelectorAll(".product-info .fine-print")].some(e=>e.textContent.includes("Taxes included"))','Unit pricing and tax-inclusive display '+width);
    await check('document.querySelectorAll(".option-swatch").length===2','Native color and image swatches render '+width);
    await click('.pickup-availability summary');
    await check('document.querySelector(".pickup-availability details").open&&document.querySelector(".pickup-availability address").textContent.includes("Fixture street")','Native pickup disclosure reveals actual fixture location '+width);
    await check('document.querySelector("[data-recipient-fields]").hidden&&!document.querySelector("[data-recipient-email]").required','Gift recipient starts optional '+width);
    await click('[data-recipient-toggle]');await click('.add-button');
    await check('!document.querySelector("[data-recipient-fields]").hidden&&document.querySelector("[data-recipient-email]").validity.valueMissing','Recipient email is required before native submit '+width);
    await fill('[data-recipient-email]','recipient@example.com');
    await check('document.querySelector("[data-recipient-date]").min&&document.querySelector("[data-recipient-date]").max&&Number(document.querySelector("[data-recipient-offset]").value)===new Date().getTimezoneOffset()','Recipient local schedule bounds and timezone '+width);
    await click('[data-recipient-toggle]');
    await check('!new FormData(document.querySelector("form[action=\\"/cart/add\\"]")).has("properties[Recipient email]")','Disabling recipient excludes optional data from submission '+width);
    await click('[data-recipient-toggle]');
    await check('document.querySelector("[data-recipient-email]").value==="recipient@example.com"','Recipient toggle retains draft '+width);
    for(const el of ['#shopify-section-related','#shopify-section-complementary']) {
      await evaluate('document.querySelector('+JSON.stringify(el)+').scrollIntoView({block:"center",behavior:"instant"})');
      await waitFor('document.querySelector('+JSON.stringify(el)+').querySelectorAll(".product-card").length===4');
      await check('document.documentElement.scrollWidth<=innerWidth','Recommendation intent renders and fits '+width+' '+el);
    }
    await navigate('/products/piece-0?reorder=1');
    await check('document.querySelector(".product-block:first-child").classList.contains("product-block--description")&&document.querySelector(".add-button")','Merchant block order changes while retaining purchase form '+width);
    await navigate('/search');await fill('input[type=search]','stone');
    await waitFor('document.querySelector("[data-suggestions]").textContent.includes("stone pendant")');
    await check('document.querySelector("input[type=search]").getAttribute("aria-expanded")==="true"&&document.querySelector("[data-suggestions]").textContent.includes("Our story")','Predictive search returns products, queries and pages '+width);
    await command('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowDown'});
    await check('document.querySelector("[data-suggestions]").contains(document.activeElement)','Predictive search keyboard reaches results '+width);
    await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape'});
    await check('document.querySelector("[data-suggestions]").hidden&&document.activeElement.matches("input[type=search]")','Escape closes suggestions and restores focus '+width);
    await fill('input[type=search]','slow');await delay(240);await fill('input[type=search]','fresh');
    await waitFor('document.querySelector("[data-suggestions]").textContent.includes("fresh pendant")');await delay(750);
    await check('!document.querySelector("[data-suggestions]").textContent.includes("slow pendant")','Older suggestion response cannot overwrite newer search '+width);
    await fill('input[type=search]','failed');
    await waitFor('document.querySelector("[data-search-status]").textContent.includes("unavailable")');
    await click('.search-form button');await settled('/search');
    await check('new URL(location.href).searchParams.get("q")==="failed"','Suggestion failure preserves native full-search submission '+width);
    await navigate('/?newsletter=1&accounts=1');await click('#Newsletter-newsletter button');
    await check('document.querySelector("#NewsletterEmail-newsletter").validity.valueMissing&&!!document.querySelector("header shopify-account")','Newsletter validation and account component at '+width);
    await fill('#NewsletterEmail-newsletter','subscriber@example.com');await click('#Newsletter-newsletter button');await settled('/newsletter-fixture');
    const submissions=await(await fetch(origin+'/__fixture/requests')).json();
    assert(submissions.some(r=>r.path==='/newsletter-fixture'&&r.fields.some(([k,v])=>k==='contact[tags]'&&v==='newsletter')));checks++;
    await navigate('/blogs/stories/article');await click('.article-comments button');
    await check('document.querySelector("#CommentName-main").validity.valueMissing&&document.querySelector(".article-comments").textContent.includes("A fixture comment")','Existing article comments and native required validation '+width);
    await check('document.documentElement.scrollWidth<=innerWidth','Feature pages fit '+width);
    await evaluate('document.activeElement.blur()');
    const shot=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
    await writeFile(new URL(`features-${width}.png`,artifacts),Buffer.from(shot.data,'base64'));
  }
  for(const width of [1440,390,320]){
    await command('Emulation.setDeviceMetricsOverride',{width,height:width<800?844:1000,deviceScaleFactor:1,mobile:width<800});
    await command('Emulation.setScriptExecutionDisabled',{value:true});
    await navigate('/products/piece-0?sharing=1');
    await check('document.querySelectorAll("public-item-share").length===1&&document.querySelector("[data-share-url]").value==="https://fixture.example/products/piece-0"&&document.querySelector("[data-share-copy]").hidden','Public share block retains native no-script fallback '+width);
    await click('public-item-share summary');
    await check('new URL(document.querySelector("[data-share-destination=pinterest]").href).searchParams.get("media").startsWith("https://fixture.example/")&&new URL(document.querySelector("[data-share-destination=facebook]").href).searchParams.get("app_id")==="123456"','Liquid visitor handoffs use explicit public sources '+width);
    await check('document.querySelector("form[action=\'/cart/add\'] input[name=id]")&&document.documentElement.scrollWidth<=innerWidth','Public share block preserves native commerce and width '+width);
    await navigate('/collections/all?sharing=1');await check('document.querySelectorAll(".product-card public-item-share").length>1','Product cards opt into the same share snippet '+width);
    await command('Emulation.setScriptExecutionDisabled',{value:false});
    await command('Page.addScriptToEvaluateOnNewDocument',{source:`Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.shareFixture=data;if(window.cancelShare)throw new DOMException('Cancel','AbortError');}});Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copiedPublicURL=text;}}});`});
    await navigate('/products/piece-0?sharing=1');
    await waitFor('document.querySelector("public-item-share").actions&&!document.querySelector("[data-share-copy]").hidden');
    await click('public-item-share summary');await click('[data-share-copy]');
    await check('copiedPublicURL==="https://fixture.example/products/piece-0"&&document.querySelector("[data-share-status]").textContent.includes("copied")','Shared canonical clipboard contract works in native Shopify markup '+width);
    await click('[data-share-native]');await check('shareFixture.url===copiedPublicURL&&!shareFixture.image&&document.querySelector("[data-share-status]").textContent.includes("handed")','Device action sends public URL/title/text only '+width);
    await evaluate('window.cancelShare=true');await click('[data-share-native]');
    await check('document.querySelector("[data-share-status]").textContent.includes("cancelled")','Native share cancellation stays honest '+width);
    await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    await check('!document.querySelector("public-item-share details").open&&document.activeElement.matches("public-item-share summary")','Sharing Escape restores native focus '+width);
    await evaluate('window.shareHost=document.querySelector("public-item-share");window.shareDetails=shareHost.querySelector("details");shareHost.remove();document.querySelector(".product-info-body").append(shareHost)');
    await check('shareHost.actions&&shareHost.querySelector("details")===shareDetails&&!shareHost.querySelector("[data-share-copy]").disabled','Native section reconnect rebinds the same markup '+width);
    await click('public-item-share summary');const shot=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`sharing-${width}.png`,artifacts),Buffer.from(shot.data,'base64'));
  }
  const result = {passed: checks, widths: [1440, 390, 320], commerceJavaScriptDisabled: true, carouselJavaScriptEnabled: true, renderer: 'LiquidJS with explicit Shopify fixture adapters', providerWrites: false, realShopifyCheckoutVerified: false};
  await writeFile(new URL('result.json', artifacts), JSON.stringify(result, null, 2));console.log(JSON.stringify(result));
} finally {socket?.close();chrome?.kill();await preview.dispose();await delay(200);await rm(profile, {recursive: true, force: true});}
