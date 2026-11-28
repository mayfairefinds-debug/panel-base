import { RECORD_EXAMPLES } from '../dist/presets/record-examples.js';
import { PUBLIC_SHARE_EXAMPLES } from '../dist/presets/public-share-examples.js';
// Original dependency-free Chrome/CDP acceptance against the actual public package.
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { packageEmbed } from './package-embed.mjs';
const packageRoot = await mkdtemp(join(tmpdir(),'embed-browser-package-'));
const prepared = await packageEmbed({output:packageRoot});
const extracted = join(packageRoot,'extracted');execFileSync('unzip',['-q',prepared.zip,'-d',extracted]);
const inventory = JSON.parse(await readFile(join(extracted,'checksums.json'),'utf8'));
const files = new Map(await Promise.all(inventory.files.map(async entry => [entry.path,await readFile(join(extracted,entry.path))])));
const fixture = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Conflicting host fixture</title><style>html{--text:hotpink;--accent:red}body{margin:0;background:#eee;color:rgb(120,0,0);font:20px serif;min-height:2200px}button,a,p,div{font:inherit;color:inherit;box-sizing:content-box}div{position:relative!important;pointer-events:auto!important;display:grid!important;background:orange!important;--text:red!important;--accent:red!important}button{background:yellow;padding:9px;border:3px solid red}#host-button{position:fixed;top:10px;left:100px;z-index:1}main{padding:90px 20px}input{border:4px solid purple}</style></head><body><button id="host-button" onclick="this.dataset.clicks=String(Number(this.dataset.clicks||0)+1)">Host cart</button><main><h1>Existing website</h1><label>Host field <input value="Preserved"></label><a href="#footer">Host navigation</a><p>Existing catalog and checkout are owned by the host.</p></main><footer id="footer">End</footer></body></html>`;
const types = { '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.html':'text/html' };
const assets = createServer((req,res) => {
  const path = new URL(req.url,'http://fixture').pathname;
  const [, mode, ...parts] = path.split('/'); const name=parts.join('/');
  if (mode !== 'nocors') res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Timing-Allow-Origin','*');
  if (mode === 'broken' && name === 'components/panels.js') {res.writeHead(404).end();return;}
  if (name === 'oversize.json') {res.writeHead(200,{'Content-Type':'application/json'}).end('x'.repeat(40000));return;}
  if (name === 'slow.json') {const timer=setTimeout(()=>res.end(files.get('embed/example.json')),5000);req.on('close',()=>clearTimeout(timer));return;}
  const body=files.get(name);res.writeHead(body?200:404,{'Content-Type':types[extname(name)]||'text/plain'}).end(body||'Missing');
});
const host = createServer((req,res) => { if (req.url === '/csp') res.setHeader('Content-Security-Policy',"style-src 'none'"); res.writeHead(200,{'Content-Type':'text/html'}).end(fixture); });
const profile=await mkdtemp(join(tmpdir(),'embed-chrome-'));let chrome,socket,sequence=0,interceptedDrag;const pending=new Map(), requests=[], imageErrors=[], heldImages=[];
const imageFixtureURLs=new Set([...RECORD_EXAMPLES.flatMap(example=>example.inspection.images.map(image=>image.url)),'https://image-fixture.example.invalid/missing.svg','https://image-fixture.example.invalid/no-cors.svg','https://image-fixture.example.invalid/delayed.svg']);
async function fulfillImage(requestId,url) {
  const label=new URL(url).pathname.slice(1).replace(/[^a-zA-Z0-9.-]/g,'');
  const width=url.includes('jewelry-2')?260:240,height=url.includes('jewelry-2')?200:160;
  const body=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="#b5d8e8"/><rect x="12" y="12" width="216" height="136" fill="#f8fafb" stroke="#345"/><text x="24" y="80" font-size="14">${label}</text></svg>`).toString('base64');
  await command('Fetch.fulfillRequest',{requestId,responseCode:url.endsWith('/missing.svg')?404:200,responseHeaders:[{name:'Content-Type',value:'image/svg+xml'},...(url.endsWith('/no-cors.svg')?[]:[{name:'Access-Control-Allow-Origin',value:'*'}]),{name:'Cache-Control',value:'no-store'}],body:url.endsWith('/missing.svg')?Buffer.from('Missing fixture').toString('base64'):body});
}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function command(method,params={}) {return new Promise((resolve,reject)=>{const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error(`Timeout: ${method}`));},20000);pending.set(id,{resolve:v=>{clearTimeout(timer);resolve(v);},reject:e=>{clearTimeout(timer);reject(e);}});socket.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression) {const result=await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,replMode:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value;}
async function check(expression,label) {if(!await evaluate(expression))throw Error(label+'; '+await evaluate(`document.querySelector('#status')?.textContent||''`));console.log('PASS '+label);}
async function navigate(url) {await command('Page.navigate',{url});for(let n=0;n<100;n++){if(await evaluate('document.readyState === "complete" && Boolean(document.querySelector("#host-button, #builder"))'))return;await delay(50);}throw Error('Fixture not ready');}
async function bringIntoView(expression){
  await evaluate(`(()=>{const node=${expression};node.scrollIntoView({block:'nearest',inline:'nearest'});const body=node.closest('base-panel')?.shadowRoot.querySelector('.body');if(!body)return;const r=node.getBoundingClientRect(),b=body.getBoundingClientRect();if(r.top<b.top+4||r.bottom>b.bottom-4)body.scrollTop+=r.top-b.top-Math.max(4,(body.clientHeight-r.height)/2);})()`);
}
async function click(expression,{scroll=true}={}) {if(scroll)await bringIntoView(expression);const point=await evaluate(`(()=>{const r=(${expression}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);await command('Input.dispatchMouseEvent',{type:'mouseMoved',...point});await command('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});await command('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});}
async function addCatalog(id){
  const selector=`collection().querySelector('[aria-label="Add ${id}"]')`;
  if(!await evaluate(`(${selector}).getClientRects().length>0`))await click(`collection().querySelector('[data-item-id="${id}"] [data-row-actions-trigger]')`);
  await delay(50);
  if(await evaluate(`collection().querySelectorAll('base-preview')[1].open`))await click(selector,{scroll:false});else await click(selector);
}
async function nativeDrag(source,target){
  interceptedDrag=null;await command('Input.setInterceptDrags',{enabled:true});
  try{
    await bringIntoView(source);await bringIntoView(target);
    const point=expression=>evaluate(`(()=>{const r=(${expression}).getBoundingClientRect();return {x:r.left+Math.min(12,r.width/2),y:r.top+Math.min(12,r.height/2)}})()`);
    const from=await point(source),to=await point(target);
    await command('Input.dispatchMouseEvent',{type:'mouseMoved',...from});await command('Input.dispatchMouseEvent',{type:'mousePressed',...from,button:'left',clickCount:1});
    await command('Input.dispatchMouseEvent',{type:'mouseMoved',x:from.x+15,y:from.y+15,button:'left',buttons:1});
    for(let n=0;n<30&&!interceptedDrag;n++)await delay(20);
    if(!interceptedDrag)throw Error('Native collection drag did not begin');
    for(const type of ['dragEnter','dragOver','drop'])await command('Input.dispatchDragEvent',{type,...to,data:interceptedDrag});
    await command('Input.dispatchMouseEvent',{type:'mouseReleased',...to,button:'left',clickCount:1});
  }finally{await command('Input.setInterceptDrags',{enabled:false});}
}
async function key(key,code=key) {const windowsVirtualKeyCode={Enter:13,Escape:27,ArrowDown:40,ArrowUp:38,ArrowRight:39,ArrowLeft:37}[key]||0;await command('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode,...(key==='Enter'?{text:'\r',unmodifiedText:'\r'}:{})});await command('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode});}
try {
  assets.listen(0,'127.0.0.1');host.listen(0,'127.0.0.1');await Promise.all([once(assets,'listening'),once(host,'listening')]);
  const origin=`http://127.0.0.1:${host.address().port}`,cdn=`http://127.0.0.1:${assets.address().port}`;
  chrome=spawn(process.env.BASE_BROWSER_EXECUTABLE||'google-chrome',['--headless','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:['ignore','ignore','pipe']});
  let port;for(let n=0;n<100;n++){if(chrome.exitCode!==null)throw Error('Chrome exited');try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break;}catch{await delay(100);}}
  if(!port)throw Error('Chrome debugging endpoint unavailable');
  const target=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();socket=new WebSocket(target.webSocketDebuggerUrl);await once(socket,'open');
  socket.addEventListener('message',event=>{const message=JSON.parse(event.data),waiter=pending.get(message.id);if(message.method==='Input.dragIntercepted')interceptedDrag=message.params.data;if(message.method==='Network.requestWillBeSent')requests.push(message.params.request.url);if(message.method==='Fetch.requestPaused'){const {requestId,request}=message.params;if(request.url.endsWith('/delayed.svg'))heldImages.push({requestId,url:request.url});else fulfillImage(requestId,request.url).catch(error=>imageErrors.push(error.message));}if(waiter){pending.delete(message.id);message.error?waiter.reject(Error(message.error.message)):waiter.resolve(message.result);}});
  await command('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:packageRoot});
  await command('Page.enable');await command('Runtime.enable');await command('Network.enable');await command('Fetch.enable',{patterns:[{urlPattern:'https://image-fixture.example.invalid/*',requestStage:'Request'}]});
  await mkdir(new URL('../.local/browser/',import.meta.url),{recursive:true});
  await command('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  if(!process.env.EMBED_BUILDER_ONLY&&!process.env.EMBED_COMPARISON_ONLY&&!process.env.EMBED_SHARING_ONLY){
  for (const [width,height] of [[1440,1000],[390,844]]) {
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await navigate(origin);
    await evaluate(`window.E=await import('${cdn}/v0.7.0/embed/loader.js');window.M=await(await fetch('${cdn}/v0.7.0/embed/example.json')).json();window.before={color:getComputedStyle(document.body).color,html:document.documentElement.outerHTML.split('<body>')[0],body:document.body.getAttribute('style')};window.A=await E.mount({target:document.body,manifest:M});window.P=()=>document.querySelector('[data-panel-base-embed]').shadowRoot.querySelector('base-panel');window.B=await E.mount({target:document.body,manifest:{...M,features:[{...M.features[0],id:'other',placement:'left'}]}});`);
    await check(`document.querySelectorAll('[data-panel-base-embed]').length===2 && getComputedStyle(P()).color!=='rgb(120, 0, 0)' && getComputedStyle(document.body).color===before.color && document.body.getAttribute('style')===before.body && document.documentElement.outerHTML.split('<body>')[0]===before.html`,`${width}: two isolated instances, conflicting host styles preserved`);
    const accessibility=await command('Accessibility.getFullAXTree');if(!accessibility.nodes.some(node=>node.role?.value==='button'&&node.name?.value==='Information flyout'))throw Error('Flyout has no accessible name');
    console.log(`PASS ${width}: accessible native flyout button name`);
    await click('document.querySelector("#host-button")');await check(`document.querySelector('#host-button').dataset.clicks==='1'`,`${width}: closed flyouts allow native host clicks`);
    await click(`P().shadowRoot.querySelector('base-tab').shadowRoot.querySelector('button')`);
    await check(`P().hasAttribute('open') && !P().shadowRoot.querySelector('.shell').inert && P().shadowRoot.activeElement===P().shadowRoot.querySelector('.close')`,`${width}: native tab click opens existing panel and focuses close`);
    await check(`getComputedStyle(P()).transitionDuration==='0s'`,`${width}: reduced motion disables panel travel`);
    const openShot=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/embed-open-${width}.png`,import.meta.url),Buffer.from(openShot.data,'base64'));
    await key('Escape');await check(`!P().hasAttribute('open') && P().shadowRoot.querySelector('.shell').inert && P().shadowRoot.activeElement===P().shadowRoot.querySelector('base-tab')`,`${width}: scoped Escape closes with inert content and focus return`);
    await click('document.querySelector("#host-button")');await key('Escape');await check(`document.querySelector('#host-button').dataset.clicks==='2' && document.activeElement.id==='host-button'`,`${width}: host interaction survives preview and Escape`);
    await evaluate(`window.scrollTo(0,600)`);await check(`scrollY===600 && getComputedStyle(document.body).overflow!=='hidden'`,`${width}: page scrolling has no body lock`);
    for (const placement of ['left','right','top','bottom','floating']) {
      await evaluate(`A.update({...M,features:[{...M.features[0],type:'panel',placement:'${placement}',text:'<img src=x onerror=alert(1)>'}]});if(P().hasAttribute('edge'))P().toggle();`);
      await check(`P().querySelector('p').textContent==='<img src=x onerror=alert(1)>' && !P().querySelector('img') && P().getBoundingClientRect().left>=-1 && P().getBoundingClientRect().right<=innerWidth+1`,`${width}: ${placement} fits viewport and renders untrusted content as text`);
    }
    await evaluate(`window.saved=P();try{A.update({...M,version:9})}catch{};`);await check(`saved===P()`,`${width}: invalid update retains mounted content`);
    await evaluate(`A.dispose();A.dispose();B.dispose();`);await check(`!document.querySelector('[data-panel-base-embed]') && document.querySelector('input').value==='Preserved'`,`${width}: dispose removes only owned DOM and preserves host fields`);
    const windowObject=(await command('Runtime.evaluate',{expression:'window'})).result.objectId;
    const listenersBefore=(await command('DOMDebugger.getEventListeners',{objectId:windowObject})).listeners.length;
    await evaluate(`for(let n=0;n<8;n++){const r=await E.mount({target:document.body,manifest:M});r.dispose();}`);await check(`!document.querySelector('[data-panel-base-embed]')`,`${width}: repeat mounting and disposal`);
    const listenersAfter=(await command('DOMDebugger.getEventListeners',{objectId:windowObject})).listeners.length;
    if(listenersAfter!==listenersBefore)throw Error('Window listeners leaked during repeated mounts');
    console.log(`PASS ${width}: window listener count returns to baseline`);
    await evaluate(`const abort=new AbortController();abort.abort();window.cancelled=false;try{await E.mount({target:document.body,manifest:M,signal:abort.signal})}catch{cancelled=true}`);
    await check(`cancelled && !document.querySelector('[data-panel-base-embed]')`,`${width}: cancelled mount leaves no owned node`);
  }
  await navigate(origin);
  await evaluate(`window.readyPromise=new Promise(resolve=>{const s=document.createElement('script');s.type='module';s.src='${cdn}/v0.7.0/embed/loader.js';s.dataset.panelBaseConfig='${cdn}/v0.7.0/embed/example.json';s.addEventListener('panel-base-ready',()=>resolve(true));s.addEventListener('panel-base-error',e=>resolve(e.detail));document.body.append(s);window.installScript=s;});`);
  // Await separately so the module can finish its DOM-ready bootstrap.
  await check(`await readyPromise===true`, 'cross-origin versioned script bootstraps with public JSON');
  await evaluate(`window.E=await import('${cdn}/v0.7.0/embed/loader.js');window.handle=E.install(installScript);window.handle2=E.install(installScript);`);
  await check(`handle===handle2 && document.querySelectorAll('[data-panel-base-embed]').length===1`, 'duplicate install is idempotent');
  await evaluate(`installScript.remove();await new Promise(r=>setTimeout(r,30));`);await check(`!document.querySelector('[data-panel-base-embed]')`, 'removing installation script rolls back feature');
  for (const mode of ['broken','nocors']) {
    await navigate(origin);
    await evaluate(`window.failure='';try{const e=await import('${cdn}/${mode}/embed/loader.js');const m=await(await fetch('${cdn}/v0.7.0/embed/example.json')).json();await e.mount({target:document.body,manifest:m});}catch(error){failure=error.message}`);
    await check(`Boolean(failure) && !document.querySelector('[data-panel-base-embed]')`,`${mode}: module failure leaves host unaffected`);
  }
  await navigate(origin);
  await evaluate(`customElements.define('base-panel',class extends HTMLElement{});window.failure='';try{const e=await import('${cdn}/v0.7.0/embed/loader.js');const m=await(await fetch('${cdn}/v0.7.0/embed/example.json')).json();await e.mount({target:document.body,manifest:m})}catch(error){failure=error.message}`);
  await check(`failure.includes('Conflicting custom element') && !document.querySelector('[data-panel-base-embed]')`,'incompatible custom element registration fails before mounting');
  await navigate(origin);
  await command('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await evaluate(`window.failure='';try{await import('${cdn}/v0.7.0/embed/loader.js')}catch(e){failure=e.message}`);
  await command('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
  await check(`Boolean(failure) && !document.querySelector('[data-panel-base-embed]')`,'offline module failure leaves host unaffected');
  await navigate(origin+'/csp');
  await evaluate(`window.failure='';try{const e=await import('${cdn}/v0.7.0/embed/loader.js');const m=await(await fetch('${cdn}/v0.7.0/embed/example.json')).json();await e.mount({target:document.body,manifest:m})}catch(error){failure=error.message}`);
  await check(`Boolean(failure) && !document.querySelector('[data-panel-base-embed]')`,'CSP stylesheet rejection removes owned node');
  await navigate(origin);
  await evaluate(`window.E=await import('${cdn}/v0.7.0/embed/loader.js');window.bad=document.createElement('script');bad.type='module';bad.dataset.panelBaseConfig='${cdn}/v0.7.0/oversize.json';document.body.append(bad);window.failure='';try{await E.install(bad).ready}catch(e){failure=e.message}`);
  await check(`failure.includes('too large') && !document.querySelector('[data-panel-base-embed]')`,'streamed remote configuration is bounded');
  await evaluate(`bad.remove();window.pendingScript=document.createElement('script');pendingScript.type='module';pendingScript.dataset.panelBaseConfig='${cdn}/v0.7.0/slow.json';document.body.append(pendingScript);window.pending=E.install(pendingScript);pendingScript.remove();window.cancelled=false;try{await pending.ready}catch{cancelled=true}`);
  await check(`cancelled && !document.querySelector('[data-panel-base-embed]')`,'script removal aborts pending configuration request');
  // Inspect complete network bytes and layout shift in a fresh automatic installation.
  await navigate(origin);await evaluate(`window.shifts=[];new PerformanceObserver(list=>shifts.push(...list.getEntries().filter(e=>!e.hadRecentInput).map(e=>e.value))).observe({type:'layout-shift',buffered:true});window.E=await import('${cdn}/v0.7.0/embed/loader.js');window.M=await(await fetch('${cdn}/v0.7.0/embed/example.json')).json();window.A=await E.mount({target:document.body,manifest:M});`);
  const metrics=await evaluate(`({requests:performance.getEntriesByType('resource').length,encodedBytes:performance.getEntriesByType('resource').reduce((n,e)=>n+e.encodedBodySize,0),layoutShift:shifts.reduce((a,b)=>a+b,0)})`);console.log('Fixture metrics (cross-origin timing sizes may be hidden): '+JSON.stringify(metrics));
  await mkdir(new URL('../.local/browser/',import.meta.url),{recursive:true});const shot=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL('../.local/browser/embed-mobile.png',import.meta.url),Buffer.from(shot.data,'base64'));
  await navigate(cdn+'/v0.7.0/embed/index.html');
  await evaluate(`document.querySelector('[name=title]').value='Owner feature';document.querySelector('[name=text]').value='Owner content';`);
  await click(`document.querySelector('#builder button')`);
  for(let n=0;n<100;n++){if(await evaluate(`!document.querySelector('#export').disabled`))break;await delay(50);}
  await check(`!document.querySelector('#export').disabled && document.querySelector('[data-panel-base-embed]').shadowRoot.querySelector('base-panel p').textContent==='Owner content'`,'library installer preview uses real runtime');
  await click(`document.querySelector('#export')`);
  let exported;for(let n=0;n<100;n++){try{exported=JSON.parse(await readFile(join(packageRoot,'panel-base-manifest.json'),'utf8'));break;}catch{await delay(50);}}
  if(exported?.features[0].text!=='Owner content')throw Error('Exported manifest does not match preview');
  console.log('PASS exported JSON recreates selected feature');
  await evaluate(`document.querySelector('[name=loaderURL]').value='https://assets.example/0.7.0/embed/loader.js';document.querySelector('[name=manifestURL]').value='https://site.example/config.json';`);
  await click(`document.querySelector('#installation button')`);
  await check(`document.querySelector('#snippet').value.includes('data-panel-base-config="https://site.example/config.json"')`,'installer generates explicit HTTPS installation code');
  await click(`document.querySelector('#remove')`);await check(`!document.querySelector('[data-panel-base-embed]')`,'installer removes preview');
  // Phase 1 recipes extend this same installer/runtime/export acceptance.
  for (const [width,height] of [[1440,1000],[390,844]]) {
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await command('Emulation.setTouchEmulationEnabled',{enabled:width===390,maxTouchPoints:1});
    for (const sample of ['card','jewelry','equipment']) {
      await navigate(cdn+'/v0.7.0/embed/index.html');
      await evaluate(`document.querySelector('[name=record]').value='${sample}';document.querySelector('[name=record]').dispatchEvent(new Event('change'));`);
      await click(`document.querySelector('#builder button')`);
      for(let n=0;n<100;n++){if(await evaluate(`!document.querySelector('#export').disabled`))break;await delay(50);}
      await check(`!document.querySelector('#export').disabled`,`${width}: ${sample} recipe applies through existing preview`);
      await evaluate(`window.recipePanel=()=>document.querySelector('[data-panel-base-embed]').shadowRoot.querySelector('base-panel');`);
      if(width===390) {
        const point=await evaluate(`(()=>{const r=recipePanel().shadowRoot.querySelector('base-tab').shadowRoot.querySelector('button').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
        await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await check(`recipePanel().hasAttribute('open')`,`${width}: ${sample} flyout opens with native touch`);
      } else { await click(`recipePanel().shadowRoot.querySelector('base-tab').shadowRoot.querySelector('button')`); }
      await check(`recipePanel().textContent.includes('-20%') && recipePanel().textContent.includes('Unknown') && recipePanel().textContent.includes('America/New_York')`,`${width}: ${sample} comparison, missing values, and event timezone`);
      await check(`recipePanel().querySelectorAll('svg [data-mark=line]').length===2 && !recipePanel().querySelector('img')`,`${width}: ${sample} history keeps its missing sample gap`);
      await check(`document.documentElement.scrollWidth<=innerWidth+1 && recipePanel().scrollWidth<=recipePanel().clientWidth+1`,`${width}: ${sample} recipe fits without page overflow`);
      const shot=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/record-${sample}-${width}.png`,import.meta.url),Buffer.from(shot.data,'base64'));
      await evaluate(`recipePanel().querySelector('summary').focus();recipePanel().querySelector('summary').scrollIntoView({block:'nearest'});`);await key('Enter');
      await check(`recipePanel().querySelector('details').open && recipePanel().querySelector('summary').getBoundingClientRect().bottom<=recipePanel().getBoundingClientRect().bottom`,`${width}: ${sample} dated samples reachable by keyboard and internal scroll`);
      await evaluate(`window.completionSection=()=>recipePanel().querySelector('[data-record-completion]');`);
      if(sample==='equipment') await check(`completionSection().textContent.includes('No target defined') && !completionSection().querySelector('progress') && !completionSection().textContent.includes('%')`,`${width}: empty target renders no percentage or invented progress`);
      else await check(`completionSection().querySelector('progress').value===${sample==='card'?2:4} && completionSection().querySelector('progress').max===${sample==='card'?3:5}`,`${width}: ${sample} completion uses ${sample==='card'?'unique IDs':'explicit quantities'}`);
      await evaluate(`completionSection().querySelector('summary').focus();completionSection().querySelector('summary').scrollIntoView({block:'nearest'});`);await key('Enter');
      await check(`completionSection().querySelector('details').open && completionSection().textContent.includes('Unrelated items')`,`${width}: ${sample} missing-item diagnostics are keyboard accessible`);
      const completionShot=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/completion-${sample}-${width}.png`,import.meta.url),Buffer.from(completionShot.data,'base64'));
      await evaluate(`window.matcher=()=>recipePanel().querySelector('[data-list-matcher]');`);
      await check(`matcher().snapshot().confirmed.length===1 && matcher().snapshot().ambiguous.length===1 && matcher().snapshot().unmatched.length===2 && matcher().snapshot().totals[0].quantity===2`,`${width}: ${sample} matching keeps ambiguity and partial suggestions out of totals`);
      await check(`matcher().scrollWidth<=matcher().clientWidth+1`,`${width}: ${sample} matching fits panel width`);
      await evaluate(`matcher().querySelector('textarea').value='3\\t${sample}-2';matcher().querySelector('textarea').dispatchEvent(new Event('input',{bubbles:true}));`);
      await check(`matcher().snapshot()===null && !matcher().querySelector('[data-matching-results]').textContent`,`${width}: ${sample} draft invalidates stale results`);
      await evaluate(`matcher().querySelector('button').scrollIntoView({block:'center'});matcher().querySelector('button').focus();`);await key('Enter');
      await check(`matcher().snapshot().ready && matcher().snapshot().totals[0].id==='${sample}-2' && matcher().snapshot().totals[0].quantity===3`,`${width}: ${sample} native Match action resolves only explicitly supplied ID`);
      if (sample === 'card') {
        await command('Runtime.evaluate',{expression:`window.cloneOfRecord=structuredClone((await import('${cdn}/v0.7.0/presets/record-examples.js')).RECORD_EXAMPLES[0].record)`,awaitPromise:true,replMode:true});
        await rm(join(packageRoot,'panel-base-manifest.json'),{force:true});
        await click(`document.querySelector('#export')`);
        let config;for(let n=0;n<100;n++){try{config=JSON.parse(await readFile(join(packageRoot,'panel-base-manifest.json'),'utf8'));break;}catch{await delay(50);}}
        if(!config?.features[0].record)throw Error('Record recipe missing from export');
        await click(`document.querySelector('#remove')`);
        await evaluate(`window.E=await import('${cdn}/v0.7.0/embed/loader.js');window.recipeManifest=${JSON.stringify(config)};window.recipeRuntime=await E.mount({target:document.body,manifest:recipeManifest});window.recipeNode=()=>document.querySelector('[data-panel-base-embed]').shadowRoot.querySelector('base-panel');`);
        await check(`recipeNode().querySelector('[data-record-details]') && recipeNode().textContent.includes('sample-option-foil') && recipeNode().textContent.includes('Unavailable')`,`${width}: exported record recreates exact read-only source options`);
        await evaluate(`recipeNode().toggle();window.recipeContent=recipeNode().querySelector('[data-record-details]');window.oldMatcher=recipeNode().querySelector('[data-list-matcher]');recipeNode().minimize();recipeNode().restore();recipeNode().dock('left');`);
        await check(`recipeContent===recipeNode().querySelector('[data-record-details]')`,`${width}: recipe survives existing panel lifecycle without remount`);
        await evaluate(`recipeManifest.features[0].record.comparison.reference.value=0;recipeRuntime.update(recipeManifest);`);
        await check(`recipeNode().textContent.includes('non-positive reference')`,`${width}: zero reference retains difference without percentage`);
        await evaluate(`recipeManifest.features[0].record.comparison.reference.value=30;recipeManifest.features[0].record.comparison.reference.currency='EUR';recipeRuntime.update(recipeManifest);`);
        await check(`recipeNode().textContent.includes('Comparison unavailable')`,`${width}: incompatible currencies show unavailable`);
        await check(`recipeNode().querySelector('[data-record-completion] progress').value===2`,`${width}: exported completion data recreates the same progress`);
        await evaluate(`recipeManifest.features[0].record.completion={label:'Supplied quantities',mode:'quantity',targets:[{id:'a',quantity:1},{id:'b',quantity:1}],present:[{id:'a',quantity:100},{id:'other',quantity:7}]};recipeRuntime.update(recipeManifest);`);
        await check(`recipeNode().querySelector('[data-record-completion] progress').value===1 && recipeNode().querySelector('[data-record-completion] progress').max===2 && recipeNode().textContent.includes('50%')`,`${width}: excess quantity cannot cover another target ID`);
        await evaluate(`window.previousCompletion=recipeNode();recipeManifest.features[0].record.completion.present[0].quantity=-1;window.rejected=false;try{recipeRuntime.update(recipeManifest)}catch{rejected=true}`);
        await check(`rejected && previousCompletion===recipeNode()`,`${width}: invalid completion update preserves the mounted instance`);
        await evaluate(`recipeRuntime.dispose();`);await check(`!document.querySelector('[data-panel-base-embed]')`,`${width}: record resources leave with addon disposal`);
      } else { await click(`document.querySelector('#remove')`); }
    }
  }
  // Explicit original image fixtures: HTTPS references are fulfilled locally, never fetched remotely.
  for(const [width,height] of [[1440,1000],[390,844]]) {
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await command('Emulation.setTouchEmulationEnabled',{enabled:width===390,maxTouchPoints:1});
    for(const example of RECORD_EXAMPLES.slice(0,2)) {
      await navigate(cdn+'/v0.7.0/embed/index.html');
      await evaluate(`document.querySelector('[name=record]').value='${example.id}';document.querySelector('[name=record]').dispatchEvent(new Event('change'));document.querySelector('[name=imageURL1]').value='${example.inspection.images[0].url}';document.querySelector('[name=imageURL2]').value='${example.inspection.images[1].url}';document.querySelector('[name=imageLabel1]').value='${example.inspection.images[0].label}';document.querySelector('[name=imageLabel2]').value='${example.inspection.images[1].label}';document.querySelector('[name=imageView]').value='compare';`);
      await click(`document.querySelector('#builder button')`);
      for(let n=0;n<100;n++){if(await evaluate(`!document.querySelector('#export').disabled`))break;await delay(50);}
      await evaluate(`window.imagePanel=()=>document.querySelector('[data-panel-base-embed]').shadowRoot.querySelector('base-panel');window.inspector=()=>imagePanel().querySelector('[data-image-inspector]');`);
      await click(`imagePanel().shadowRoot.querySelector('base-tab').shadowRoot.querySelector('button')`);
      for(let n=0;n<100;n++){if(await evaluate(`inspector()?.querySelectorAll('img').length===2 && [...inspector().querySelectorAll('img')].every(i=>i.complete&&i.naturalWidth>0) && [...inspector().querySelectorAll('input[type=range]')].every(i=>!i.disabled)`))break;await delay(50);}
      await check(`inspector().snapshot().view==='compare' && inspector().querySelectorAll('img').length===2 && [...inspector().querySelectorAll('img')].every(i=>i.naturalWidth>0)`,`${width}: ${example.id} side-by-side images decode from supplied HTTPS references`);
      await check(`document.documentElement.scrollWidth<=innerWidth+1 && inspector().scrollWidth<=inspector().clientWidth+1`,`${width}: inspector controls fit the available width`);
      await check(`[...inspector().querySelectorAll('[data-image-viewport]')].every(v=>{const r=v.querySelector('img').getBoundingClientRect();return r.width<=v.clientWidth+1&&r.height<=v.clientHeight+1})`,`${width}: Fit respects each image aspect ratio and both viewport dimensions`);
      await evaluate(`inspector().querySelector('[aria-label="Image 1 zoom percent"]').focus();`);for(let n=0;n<4;n++)await key('ArrowRight');
      await check(`inspector().snapshot().zoom[0]===200 && inspector().snapshot().zoom[1]===100`,`${width}: independent native keyboard zoom`);
      for(let n=0;n<100;n++){if(await evaluate(`(()=>{const v=inspector().querySelector('[data-image-viewport]');return v.scrollWidth>v.clientWidth})()`))break;await delay(50);}
      await evaluate(`inspector().querySelector('[data-image-viewport]').focus();`);await key('ArrowRight');await delay(200);
      await check(`inspector().querySelector('[data-image-viewport]').scrollLeft>0`,`${width}: enlarged image pans through native keyboard scrolling`);
      if(width===390) {
        const point=await evaluate(`(()=>{const v=inspector().querySelector('[data-image-viewport]');v.scrollLeft=0;v.scrollIntoView({block:'center'});const r=v.getBoundingClientRect();return {x:r.left+r.width*.75,y:r.top+r.height/2}})()`);
        await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,id:1}]});
        for(let step=1;step<=6;step++){await delay(40);await command('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:point.x-step*10,y:point.y,id:1}]});}
        await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await delay(200);
        await check(`inspector().querySelector('[data-image-viewport]').scrollLeft>0`,`${width}: image pans with native touch scrolling`);
      }
      await click(`inspector().querySelector('[aria-label="Fit Image 1"]')`);
      await check(`inspector().snapshot().zoom[0]===100 && inspector().querySelector('[data-image-viewport]').scrollLeft===0`,`${width}: Fit resets zoom and scroll`);
      await evaluate(`inspector().querySelector('[aria-label="Inspection view"]').value='single';inspector().querySelector('[aria-label="Inspection view"]').dispatchEvent(new Event('change'));const picker=inspector().querySelector('[aria-label="Image 1 selection"]');picker.value='image-2';picker.dispatchEvent(new Event('change'));`);
      await check(`inspector().snapshot().view==='single' && inspector().snapshot().selectedIds[0]==='image-2' && inspector().snapshot().zoom[0]===100`,`${width}: explicit source switch preserves ID and resets to Fit`);
      // Reset has a native text label, while per-pane Fit has explicit aria labels.
      await click(`[...inspector().querySelectorAll('button')].find(b=>b.textContent==='Reset inspection')`);
      await check(`inspector().snapshot().view==='compare' && inspector().snapshot().selectedIds.join(',')==='image-1,image-2'`,`${width}: Reset restores initial view and source selection`);
      for(let n=0;n<100;n++){if(await evaluate(`[...inspector().querySelectorAll('img')].every(i=>i.complete&&i.naturalWidth>0)`))break;await delay(50);}
      await evaluate(`inspector().scrollIntoView({block:'nearest'});`);
      const capture=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/inspection-${example.id}-${width}.png`,import.meta.url),Buffer.from(capture.data,'base64'));
      await rm(join(packageRoot,'panel-base-manifest.json'),{force:true});await click(`document.querySelector('#export')`);
      let config;for(let n=0;n<100;n++){try{config=JSON.parse(await readFile(join(packageRoot,'panel-base-manifest.json'),'utf8'));break;}catch{await delay(50);}}
      if(config?.features[0].record.inspection.images.length!==2)throw Error('Image sources missing from existing export');
      await click(`document.querySelector('#remove')`);
      await evaluate(`window.E=await import('${cdn}/v0.7.0/embed/loader.js');window.imageManifest=${JSON.stringify(config)};window.imageRuntime=await E.mount({target:document.body,manifest:imageManifest});window.savedInspector=inspector();imagePanel().dock('left');imagePanel().minimize();imagePanel().restore();`);
      await check(`savedInspector===inspector() && inspector().snapshot().view==='compare'`,`${width}: exported images recreate through the same runtime and retain nodes through panel lifecycle`);
      await evaluate(`imageManifest.features[0].record.inspection.images[0].url='https://image-fixture.example.invalid/missing.svg';imageRuntime.update(imageManifest);`);
      for(let n=0;n<100;n++){if(await evaluate(`inspector().textContent.includes('Image unavailable')`))break;await delay(50);}
      await check(`inspector().textContent.includes('Image unavailable') && inspector().querySelector('[aria-label="Image 1 zoom percent"]').disabled`,`${width}: missing image gives honest fallback and disables zoom`);
      await evaluate(`imageManifest.features[0].record.inspection.images[0].url='https://image-fixture.example.invalid/no-cors.svg';imageRuntime.update(imageManifest);`);
      for(let n=0;n<100;n++){if(await evaluate(`inspector().textContent.includes('Image unavailable')`))break;await delay(50);}
      await check(`inspector().textContent.includes('Image unavailable')`,`${width}: rejected image CORS does not expose a substitute`);
      await evaluate(`window.previousImagePanel=imagePanel();imageManifest.features[0].record.inspection.images[0].url='javascript:alert(1)';window.invalidImage=false;try{imageRuntime.update(imageManifest)}catch{invalidImage=true}`);
      await check(`invalidImage && previousImagePanel===imagePanel()`,`${width}: unsafe source update retains mounted instance`);
      await evaluate(`imageManifest.features[0].record.inspection.images[0].url='https://image-fixture.example.invalid/delayed.svg';imageRuntime.update(imageManifest);`);
      for(let n=0;n<100&&!heldImages.length;n++)await delay(50);
      await evaluate(`window.oldInspector=inspector();imageRuntime.dispose();`);
      for(const held of heldImages.splice(0))try{await fulfillImage(held.requestId,held.url);}catch{}
      await check(`!document.querySelector('[data-panel-base-embed]') && !oldInspector.querySelector('img')`,`${width}: disposal cancels pending image ownership and removes owned resources`);
    }
  }
  }
  if(!process.env.EMBED_COMPARISON_ONLY&&!process.env.EMBED_SHARING_ONLY){
  // UC-15 native interactions in the same extracted addon, using supplied presets.
  for(const [width,height]of [[1440,1000],[390,844]]){
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await command('Emulation.setTouchEmulationEnabled',{enabled:width===390,maxTouchPoints:1});
    for(const example of RECORD_EXAMPLES){
      await navigate(origin+'/');
      const config={version:1,features:[{id:'draft-owner',type:'panel',catalogId:'workspace-panels-3',title:'Collection draft',text:'Supplied public examples',placement:'floating',record:{fields:[],values:{},builder:example.record.builder}},{id:'draft-flyout',type:'flyout',catalogId:'workspace-panels-3',title:'Draft inspector',text:'Supplied companion content',placement:'bottom',owner:{featureId:'draft-owner',depth:100}}]};
      await evaluate(`window.E=await import('${cdn}/v0.7.0/embed/loader.js');window.builderManifest=${JSON.stringify(config)};window.builderRuntime=await E.mount({target:document.body,manifest:builderManifest});window.builderPanel=()=>document.querySelector('[data-panel-base-embed]').shadowRoot.querySelector('#draft-owner');window.collection=()=>builderPanel().querySelector('[data-collection-builder]');window.builderButton=label=>[...collection().querySelectorAll('button')].find(button=>button.textContent===label);`);
      await check(`collection().snapshot().draft.units===1 && collection().snapshot().applied.length===1`,`${width}: ${example.id} builder initializes through existing addon manifest`);
      await delay(200);await addCatalog(`${example.id}-2`);
      await addCatalog(`${example.id}-1`);
      await check(`collection().snapshot().draft.units===3 && collection().snapshot().draft.entries[0].quantity===2 && collection().snapshot().applied[0].quantity===1`,`${width}: ${example.id} repeated Add combines exact IDs without applying`);
      await evaluate(`window.quantityNode=collection().querySelector('[aria-label="Quantity ${example.id}-2"]');quantityNode.scrollIntoView({block:'center'});quantityNode.focus();quantityNode.select();`);
      await command('Input.insertText',{text:'3'});
      await check(`collection().snapshot().draft.units===5 && quantityNode===collection().querySelector('[aria-label="Quantity ${example.id}-2"]')`,`${width}: ${example.id} native quantity input retains the mounted control`);
      await click(`builderButton('Undo')`);await check(`collection().snapshot().draft.units===3`,`${width}: ${example.id} existing History undo restores draft`);
      await click(`builderButton('Redo')`);await check(`collection().snapshot().draft.units===5`,`${width}: ${example.id} existing History redo restores draft`);
      if(width===390){const expression=`collection().querySelector('[aria-label="Move ${example.id}-2 up"]')`;await bringIntoView(expression);const point=await evaluate(`(()=>{const r=(${expression}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}else await click(`collection().querySelector('[aria-label="Move ${example.id}-2 up"]')`);
      await check(`collection().snapshot().draft.entries[0].id==='${example.id}-2'`,`${width}: ${example.id} native ordering controls preserve source IDs`);
      await evaluate(`builderButton('Apply collection').scrollIntoView({block:'nearest'});builderButton('Apply collection').focus();`);await key('Enter');
      await check(`!collection().snapshot().dirty && collection().snapshot().applied[0].quantity===3`,`${width}: ${example.id} explicit native Apply confirms a separate snapshot`);
      if(example.id==='card'){
        await evaluate(`builderPanel().resize(300,innerHeight-50);`);await delay(100);
        await nativeDrag(`collection().querySelector('[data-item-id="card-3"]')`,`collection().querySelector('[data-builder-item="card-2"]')`);
        await check(`collection().snapshot().draft.entries.at(-1).id==='card-3' && collection().snapshot().draft.units===6 && collection().snapshot().applied.length===2`,`${width}: native catalog drag appends a supplied exact ID without applying`);
        await nativeDrag(`collection().querySelector('[data-builder-item="card-1"]')`,`collection().querySelector('[data-builder-item="card-2"]')`);
        await check(`collection().snapshot().draft.entries[0].id==='card-1'`,`${width}: native draft drag changes order without changing quantities`);
        await click(`collection().querySelector('[aria-label="Move card-2 up"]')`);await click(`collection().querySelector('[aria-label="Remove card-3"]')`);
      }
      if(example.id==='jewelry')await check(`collection().snapshot().draft.totals.find(total=>total.key==='cost').value===null && collection().snapshot().draft.canApply`,`${width}: unknown supplied cost stays unknown and advisory does not block Apply`);
      if(example.id==='equipment')await check(`collection().snapshot().draft.totals.filter(total=>total.key==='cost').length===2`,`${width}: incompatible currencies remain separate`);
      await evaluate(`window.keptBuilder=collection();window.keptQuantity=quantityNode;builderPanel().dock('left');builderPanel().close();builderPanel().toggle();builderPanel().minimize();builderPanel().restore();`);await delay(350);
      await check(`collection()===keptBuilder && keptQuantity.isConnected && collection().snapshot().applied[0].quantity===3`,`${width}: ${example.id} drafts and controls survive existing panel lifecycle`);
      await evaluate(`const body=builderPanel().shadowRoot.querySelector('.body');body.scrollTop=body.scrollHeight;`);
      await check(`collection().scrollWidth<=collection().clientWidth+1 && document.documentElement.scrollWidth<=innerWidth+1`,`${width}: ${example.id} builder fits its panel width`);
      const shot=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/builder-${example.id}-${width}.png`,import.meta.url),Buffer.from(shot.data,'base64'));
      if(example.id==='card'){
        await evaluate(`quantityNode.value='7';quantityNode.dispatchEvent(new Event('input',{bubbles:true}));`);
        await check(`!collection().snapshot().draft.canApply && builderButton('Apply collection').disabled && collection().snapshot().draft.units===9 && collection().snapshot().applied[0].quantity===3`,`${width}: hard constraints retain experimental edits and block only Apply`);
      }
      await evaluate(`window.invalidBuilder=structuredClone(builderManifest);invalidBuilder.features[0].record.builder.entries[0].quantity=0;window.builderRejected=false;try{builderRuntime.update(invalidBuilder)}catch{builderRejected=true}`);
      await check(`builderRejected && collection()===keptBuilder`,`${width}: ${example.id} invalid configuration update preserves the live draft`);
      await evaluate(`builderRuntime.dispose();`);
      await check(`!document.querySelector('[data-panel-base-embed]') && !keptBuilder.childNodes.length`,`${width}: ${example.id} builder controls and owned resources dispose with addon`);
    }
  }
  }
  if(!process.env.EMBED_BUILDER_ONLY&&!process.env.EMBED_SHARING_ONLY){
  // UC-16 explicit mappings and existing image inspector, in the same extracted addon.
  for(const [width,height]of [[1440,1000],[390,844]]){
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await command('Emulation.setTouchEmulationEnabled',{enabled:width===390,maxTouchPoints:1});
    for(const example of RECORD_EXAMPLES){
      await navigate(origin+'/');const comparison=structuredClone(example.record.recordComparison);comparison.images=example.inspection.images;comparison.records[0].imageIds=[comparison.images[0].id];comparison.records[1].imageIds=[comparison.images[1].id];
      const config={version:1,features:[{id:'comparison-owner',type:'panel',catalogId:'workspace-panels-3',title:'Mapped records',text:'Supplied public projections',placement:'floating',record:{fields:[],values:{},recordComparison:comparison}}]};
      await evaluate(`window.E=await import('${cdn}/v0.7.0/embed/loader.js');window.comparisonManifest=${JSON.stringify(config)};window.comparisonRuntime=await E.mount({target:document.body,manifest:comparisonManifest});window.comparisonPanel=()=>document.querySelector('[data-panel-base-embed]').shadowRoot.querySelector('base-panel');window.comparisonView=()=>comparisonPanel().querySelector('[data-record-comparison]');window.comparisonInspector=()=>comparisonView().querySelector('[data-image-inspector]');`);
      await check(`comparisonView().snapshot().result.counts.equal===4 && comparisonView().snapshot().result.counts.different===2 && comparisonView().snapshot().result.counts.missing===1 && comparisonView().snapshot().result.counts.incompatible===1`,`${width}: ${example.id} mapped comparison classifies strict equality and uncertainty`);
      await bringIntoView(`comparisonInspector()`);
      for(let n=0;n<100;n++){if(await evaluate(`[...comparisonInspector().querySelectorAll('img')].length===2 && [...comparisonInspector().querySelectorAll('img')].every(image=>image.complete&&image.naturalWidth>0) && !comparisonInspector().querySelector('input[type=range]').disabled`))break;await delay(50);}
      await check(`comparisonInspector().querySelectorAll('img').length===2 && [...comparisonInspector().querySelectorAll('img')].every(image=>image.naturalWidth>0) && comparisonInspector().snapshot().selectedIds[0]==='${comparison.images[0].id}' && comparisonInspector().snapshot().selectedIds[1]==='${comparison.images[1].id}'`,`${width}: ${example.id} selected record images decode through the reused inspector`);
      await bringIntoView(`comparisonInspector().querySelector('[aria-label="Image 1 zoom percent"]')`);await evaluate(`comparisonInspector().querySelector('[aria-label="Image 1 zoom percent"]').focus();`);await key('ArrowRight');
      await evaluate(`window.retainedComparisonInspector=comparisonInspector();window.retainedComparisonImage=comparisonInspector().querySelector('img');`);
      const filter=`comparisonView().querySelector('input[type=checkbox]')`;await bringIntoView(filter);
      if(width===390){const point=await evaluate(`(()=>{const r=(${filter}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}else await click(filter);
      await check(`comparisonView().snapshot().differencesOnly && comparisonView().snapshot().includedFieldIds.length===4 && comparisonView().snapshot().includedFieldIds.includes('verified') && comparisonView().snapshot().includedFieldIds.includes('weight') && comparisonView().querySelectorAll('tbody tr').length===4`,`${width}: ${example.id} native differences-only keeps missing/incompatible fields`);
      await check(`comparisonInspector()===retainedComparisonInspector && comparisonInspector().querySelector('img')===retainedComparisonImage && comparisonInspector().snapshot().zoom[0]===125`,`${width}: field filtering preserves mounted originals and image view state`);
      await bringIntoView(`comparisonView().querySelector('[aria-label="Right comparison record"]')`);await evaluate(`comparisonView().querySelector('[aria-label="Right comparison record"]').focus();`);await key('ArrowUp');
      await check(`comparisonView().snapshot().selectedIds[0]===comparisonView().snapshot().selectedIds[1] && comparisonView().snapshot().result.counts.equal===7 && comparisonView().snapshot().includedFieldIds.length===1 && comparisonView().snapshot().includedFieldIds[0]==='verified'`,`${width}: ${example.id} native source selection allows self-comparison without inventing missing equality`);
      await check(`!retainedComparisonInspector.childNodes.length && comparisonInspector().snapshot().selectedIds.every(id=>id==='${comparison.images[0].id}')`,`${width}: changing record pair cleans retired inspection and uses only its mapped image IDs`);
      await click(`[...comparisonView().querySelectorAll('button')].find(button=>button.textContent==='Reset comparison')`);
      await check(`!comparisonView().snapshot().differencesOnly && comparisonView().snapshot().selectedIds[1]==='${comparison.records[1].id}' && comparisonView().querySelectorAll('tbody tr').length===8`,`${width}: comparison Reset restores configured records and field display`);
      await evaluate(`window.keptComparison=comparisonView();window.keptComparisonInspector=comparisonInspector();comparisonPanel().dock('left');comparisonPanel().close();comparisonPanel().toggle();comparisonPanel().minimize();comparisonPanel().restore();`);await delay(350);
      await check(`comparisonView()===keptComparison && comparisonInspector()===keptComparisonInspector`,`${width}: comparison and image nodes survive existing housing lifecycle`);
      await bringIntoView(`comparisonView().querySelector('[data-comparison-fields]')`);
      await check(`comparisonView().scrollWidth<=comparisonView().clientWidth+1 && document.documentElement.scrollWidth<=innerWidth+1`,`${width}: ${example.id} comparison fits narrow panels with existing table scrolling`);
      await evaluate(`window.comparisonScroll=comparisonView().querySelector('[data-collection-scroll]');comparisonScroll.focus({preventScroll:true});`);await key('ArrowRight');await delay(150);
      await check(`comparisonScroll.scrollWidth>comparisonScroll.clientWidth && comparisonScroll.scrollLeft>0`,`${width}: comparison columns remain readable through keyboard table scrolling`);
      await evaluate(`comparisonScroll.scrollLeft=0;`);
      const shot=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/comparison-${example.id}-${width}.png`,import.meta.url),Buffer.from(shot.data,'base64'));
      await evaluate(`window.invalidComparison=structuredClone(comparisonManifest);invalidComparison.features[0].record.recordComparison.records[0].values.source_amount.value='10';window.comparisonRejected=false;try{comparisonRuntime.update(invalidComparison)}catch{comparisonRejected=true}`);
      await check(`comparisonRejected && comparisonView()===keptComparison`,`${width}: malformed typed comparison update preserves mounted state`);
      await evaluate(`window.retiredComparison=comparisonView();comparisonRuntime.dispose();`);
      await check(`!document.querySelector('[data-panel-base-embed]') && !retiredComparison.childNodes.length && !keptComparisonInspector.childNodes.length`,`${width}: comparison disposal cleans images and owned controls`);
    }
  }
  }
  if(!process.env.EMBED_BUILDER_ONLY&&!process.env.EMBED_COMPARISON_ONLY){
  // UC-19 uses explicit public projections and labeled device fixtures, never real posts.
  for(const [width,height]of [[1440,1000],[390,844]]){
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await navigate(cdn+'/v0.7.0/embed/index.html');
    await evaluate(`document.querySelector('[name=type]').value='panel';document.querySelector('[name=placement]').value='floating';document.querySelector('[name=shareURL]').value='https://public.example/products/jewelry';document.querySelector('[name=shareTitle]').value='Public jewelry';document.querySelector('[name=shareImage]').value='https://public.example/jewelry.jpg';document.querySelector('[name=shareDestination][value=pinterest]').checked=true;document.querySelector('[name=shareDestination][value=email]').checked=true;`);
    await click(`document.querySelector('#builder button')`);
    for(let n=0;n<100;n++){if(await evaluate(`!document.querySelector('#export').disabled`))break;await delay(50);}
    await check(`!document.querySelector('#export').disabled&&document.querySelector('[data-panel-base-embed]').shadowRoot.querySelector('[data-public-share]').snapshot().url==='https://public.example/products/jewelry'`,`${width}: existing installer applies optional public sharing`);
    await rm(join(packageRoot,'panel-base-manifest.json'),{force:true});await click(`document.querySelector('#export')`);
    let exported;for(let n=0;n<100;n++){try{exported=JSON.parse(await readFile(join(packageRoot,'panel-base-manifest.json'),'utf8'));break;}catch{await delay(50);}}
    if(exported?.features[0].record.sharing?.url!=='https://public.example/products/jewelry'||exported.features[0].record.sharing.destinations.join(',')!=='pinterest,email')throw Error('Installer sharing export missing configured public fields');
    console.log(`PASS ${width}: actual installer JSON download retains public sharing configuration`);
    await evaluate(`document.querySelector('[name=loaderURL]').value='https://assets.example/v0.7.0/embed/loader.js';document.querySelector('[name=manifestURL]').value='https://public.example/site-manifest.json'`);
    await click(`document.querySelector('#installation button')`);
    await check(`document.querySelector('#snippet').value.includes('https://public.example/site-manifest.json')&&!document.querySelector('#snippet').value.includes('Public jewelry')`,`${width}: existing installation code references public configuration without serializing records`);
    await click(`document.querySelector('#remove')`);
    await check(`!document.querySelector('[data-panel-base-embed]')`,`${width}: installer removes public sharing through existing runtime`);
  }
  for(const [width,height]of [[1440,1000],[390,844]]){
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    for(const {id,label,...sharing}of PUBLIC_SHARE_EXAMPLES){
      await navigate(origin+'/');
      const config={version:1,features:[{id:'share-item',type:'panel',catalogId:'workspace-panels-3',title:label,text:'Fictional public sharing example',placement:'floating',record:{fields:[],values:{},sharing}}]};
      await evaluate(`window.deviceFixture={calls:[],mode:'ok'};Object.defineProperty(navigator,'share',{configurable:true,value:async value=>{deviceFixture.calls.push({kind:'share',value,active:navigator.userActivation.isActive});if(deviceFixture.mode==='cancel')throw new DOMException('Cancelled','AbortError');if(deviceFixture.mode==='fail')throw Error('Fixture denial');}});Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{deviceFixture.calls.push({kind:'copy',value,active:navigator.userActivation.isActive});if(deviceFixture.mode==='fail')throw Error('Fixture denial');}}});window.E=await import('${cdn}/v0.7.0/embed/loader.js');window.shareManifest=${JSON.stringify(config)};window.shareRuntime=await E.mount({target:document.body,manifest:shareManifest});window.sharePanel=()=>document.querySelector('[data-panel-base-embed]').shadowRoot.querySelector('base-panel');window.shareView=()=>sharePanel().querySelector('[data-public-share]');`);
      await check(`deviceFixture.calls.length===0&&!shareView().open&&!shareView().querySelector('img,iframe,script')`,`${width}: ${id} sharing mounts without device calls or third-party resources`);
      const summary=`shareView().querySelector('summary')`;await bringIntoView(summary);
      if(width===390){const point=await evaluate(`(()=>{const r=(${summary}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}else{await evaluate(`(${summary}).focus()`);await key('Enter');}
      await check(`shareView().open`,`${width}: ${id} sharing opens through native keyboard/touch disclosure`);
      await click(`shareView().querySelector('[data-share-copy]')`);
      await check(`deviceFixture.calls.at(-1).kind==='copy'&&deviceFixture.calls.at(-1).value===shareView().snapshot().url&&deviceFixture.calls.at(-1).active&&shareView().textContent.includes('Public link copied')`,`${width}: explicit native copy uses only canonical URL`);
      await click(`shareView().querySelector('[data-share-native]')`);
      await check(`deviceFixture.calls.at(-1).kind==='share'&&deviceFixture.calls.at(-1).active&&Object.keys(deviceFixture.calls.at(-1).value).sort().join(',')==='text,title,url'&&shareView().textContent.includes('handed to your device')`,`${width}: explicit native share supplies bounded public data`);
      await evaluate(`deviceFixture.mode='cancel'`);await click(`shareView().querySelector('[data-share-native]')`);
      await check(`shareView().textContent.includes('Sharing cancelled')&&deviceFixture.calls.at(-1).kind==='share'`,`${width}: cancel does not copy or claim a post`);
      await evaluate(`deviceFixture.mode='fail'`);await click(`shareView().querySelector('[data-share-copy]')`);
      await check(`shareView().querySelector('[data-share-status]').textContent.includes('could not be completed')&&shareView().getRootNode().activeElement===shareView().querySelector('[data-share-url]')`,`${width}: denied copy focuses the manual public URL fallback`);
      await evaluate(`shareView().addEventListener('click',event=>{const link=event.target.closest('a');if(link){event.preventDefault();window.visitorHandoff=link.href;}})`);
      await click(`shareView().querySelector('[data-share-destination=email]')`);
      await check(`new URL(visitorHandoff).protocol==='mailto:'&&new URL(visitorHandoff).searchParams.get('body').endsWith(shareView().snapshot().url)&&shareView().querySelector('[data-share-status]').textContent.includes('no post is confirmed')`,`${width}: configured email handoff occurs only on visitor click`);
      if(id!=='article')await check(`new URL(shareView().querySelector('[data-share-destination=pinterest]').href).searchParams.get('url')===shareView().snapshot().url&&new URL(shareView().querySelector('[data-share-destination=pinterest]').href).searchParams.get('media')===shareView().snapshot().image`,`${width}: Pinterest handoff retains supplied public URL/image`);
      await key('Escape');await check(`!shareView().open&&shareView().getRootNode().activeElement===shareView().querySelector('summary')`,`${width}: sharing Escape restores disclosure focus without closing the panel`);
      await evaluate(`window.keptShare=shareView();sharePanel().dock('left');sharePanel().close();sharePanel().toggle();sharePanel().minimize();sharePanel().restore()`);await delay(350);
      await check(`shareView()===keptShare&&shareView().scrollWidth<=shareView().clientWidth+1`,`${width}: sharing survives housing and fits narrow panels`);
      await click(`shareView().querySelector('summary')`);
      const shot=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/sharing-${id}-${width}.png`,import.meta.url),Buffer.from(shot.data,'base64'));
      await evaluate(`window.badShare=structuredClone(shareManifest);badShare.features[0].record.sharing.url='javascript:alert(1)';window.shareRejected=false;try{shareRuntime.update(badShare)}catch{shareRejected=true}`);
      await check(`shareRejected&&shareView()===keptShare`,`${width}: unsafe sharing update retains mounted instance`);
      await evaluate(`shareRuntime.update(JSON.parse(JSON.stringify(shareManifest)))`);
      await check(`!keptShare.childNodes.length&&shareView().snapshot().url===shareManifest.features[0].record.sharing.url&&!shareView().open`,`${width}: configured share export recreates without transient state`);
      await evaluate(`window.retiredShare=shareView();shareRuntime.dispose()`);
      await check(`!retiredShare.childNodes.length&&!document.querySelector('[data-panel-base-embed]')`,`${width}: sharing disposal cleans controls and listeners`);
    }
  }
  if(!process.env.EMBED_SHARING_ONLY){
  // UC-17 reuses the same extracted record/runtime and native collection actions.
  for(const [width,height]of [[1440,1000],[390,844]]){
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    for(const example of RECORD_EXAMPLES){
      await navigate(origin+'/');
      const config={version:1,features:[{id:'relationships',type:'panel',catalogId:'workspace-panels-3',title:'Supplied relationships',text:'Fictional public data',placement:'floating',record:{fields:[],values:{},related:example.record.related}}]};
      await evaluate(`window.E=await import('${cdn}/v0.7.0/embed/loader.js');window.relatedManifest=${JSON.stringify(config)};window.relatedRuntime=await E.mount({target:document.body,manifest:relatedManifest});window.relatedPanel=()=>document.querySelector('[data-panel-base-embed]').shadowRoot.querySelector('base-panel');window.relatedView=()=>relatedPanel().querySelector('[data-related-records]');relatedView().addEventListener('related-record-open',event=>window.relatedEvent=event.detail);`);
      await check(`relatedView().snapshot().result.rows.map(row=>row.id).join(',')==='${example.id}-2,${example.id}-3'&&relatedView().snapshot().result.state==='partial'&&relatedView().snapshot().result.rows[0].relationships.length===2`,`${width}: ${example.id} related projection keeps supplied order and repeated evidence`);
      const target=`relatedView().querySelector('[data-item-id] .collection-title')`;await bringIntoView(target);
      if(width===390){const point=await evaluate(`(()=>{const r=(${target}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}else{await evaluate(`(${target}).focus()`);await key('Enter');}
      await check(`relatedView().snapshot().selectedTargetId==='${example.id}-2'&&relatedEvent.sourceId==='${example.id}-1'&&relatedEvent.targetId==='${example.id}-2'`,`${width}: ${example.id} native explicit Open emits exact public identity`);
      await click(`relatedView().querySelector('[data-related-diagnostic=unknown] summary')`);
      await check(`relatedView().querySelector('[data-related-diagnostic=unknown]').open&&relatedView().textContent.includes('${example.id}-unknown')`,`${width}: unknown references stay separate and inspectable`);
      await bringIntoView(`relatedView().querySelector('select')`);await evaluate(`relatedView().querySelector('select').focus()`);await key('ArrowDown');
      await check(`relatedView().snapshot().sourceId==='${example.id}-2'&&relatedView().snapshot().selectedTargetId===null&&relatedView().snapshot().result.rows[0].id==='${example.id}-1'`,`${width}: native source selection clears stale target and retains directed reciprocal links`);
      await key('ArrowDown');await check(`relatedView().snapshot().result.state==='empty'&&relatedView().querySelector('[data-related-summary]').textContent.includes('No related records')`,`${width}: empty source remains honest`);
      await click(`[...relatedView().querySelectorAll('button')].find(button=>button.textContent==='Reset related view')`);
      await evaluate(`window.keptRelated=relatedView();relatedPanel().dock('left');relatedPanel().close();relatedPanel().toggle();relatedPanel().minimize();relatedPanel().restore()`);await delay(350);
      await check(`relatedView()===keptRelated&&relatedView().snapshot().sourceId==='${example.id}-1'`,`${width}: related source and mounted view survive panel lifecycle`);
      await check(`relatedView().scrollWidth<=relatedView().clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1`,`${width}: ${example.id} relationship controls fit narrow housing`);
      const shot=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/related-${example.id}-${width}.png`,import.meta.url),Buffer.from(shot.data,'base64'));
      await evaluate(`window.invalidRelated=structuredClone(relatedManifest);invalidRelated.features[0].record.related.records.push(invalidRelated.features[0].record.related.records[0]);window.relatedRejected=false;try{relatedRuntime.update(invalidRelated)}catch{relatedRejected=true}`);
      await check(`relatedRejected&&relatedView()===keptRelated`,`${width}: malformed related update preserves current view`);
      await evaluate(`window.relatedExport=JSON.parse(JSON.stringify(relatedManifest));relatedRuntime.update(relatedExport)`);
      await check(`relatedView()!==keptRelated&&!keptRelated.childNodes.length&&relatedView().snapshot().selectedTargetId===null&&relatedView().snapshot().sourceId==='${example.id}-1'`,`${width}: configured JSON recreates related view and disposes retired instance`);
      await evaluate(`window.retiredRelated=relatedView();relatedRuntime.dispose()`);
      await check(`!document.querySelector('[data-panel-base-embed]')&&!retiredRelated.childNodes.length`,`${width}: related disposal removes owned controls`);
    }
  }
  // UC-18 uses the same manifest/runtime and original BasePanel housing.
  for(const [width,height]of [[1440,1000],[390,844]]){
    await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await navigate(origin+'/');
    const feature=(id,type,placement,owner)=>({id,type,catalogId:'workspace-panels-3',title:id,text:'Supplied public example',placement,...(owner?{owner}: {})});
    const config={version:1,features:[feature('owner-root','panel','floating'),feature('owner-related','flyout','bottom',{featureId:'owner-root',depth:120}),feature('owner-detail','flyout','bottom',{featureId:'owner-related',depth:100,span:{unit:'ratio',value:.5}})]};
    await evaluate(`window.E=await import('${cdn}/v0.7.0/embed/loader.js');window.ownedManifest=${JSON.stringify(config)};window.ownedRuntime=await E.mount({target:document.body,manifest:ownedManifest});window.ownedPanel=id=>document.querySelector('[data-panel-base-embed]').shadowRoot.querySelector('#'+id);window.ownedChild=()=>ownedPanel('owner-related');window.ownedDetail=()=>ownedPanel('owner-detail');`);await delay(350);
    await check(`ownedChild().hasAttribute('data-panel-owned') && ownedDetail().hasAttribute('data-panel-owner-suspended')`,`${width}: addon manifest binds recursive owner references in existing housing`);
    await click(`ownedChild().tabElement.shadowRoot.querySelector('button')`);await delay(350);
    await click(`ownedDetail().tabElement.shadowRoot.querySelector('button')`);await delay(350);
    await check(`ownedChild().hasAttribute('open') && ownedDetail().hasAttribute('open') && !ownedDetail().hasAttribute('data-panel-owner-suspended')`,`${width}: nested addon tabs open through native clicks`);
    await evaluate(`window.retainedOwned=ownedChild().firstChild;ownedPanel('owner-root').move(44,50);ownedPanel('owner-root').resize(240,220);`);await delay(350);
    await check(`Math.abs(ownedChild().offsetLeft-ownedPanel('owner-root').offsetLeft)<1 && Math.abs(ownedChild().offsetTop-ownedPanel('owner-root').offsetTop-ownedPanel('owner-root').offsetHeight)<1 && ownedChild().offsetWidth===240 && ownedDetail().offsetWidth===120`,`${width}: addon descendants follow owner geometry and proportional spans`);
    await evaluate(`ownedPanel('owner-root').close();`);await delay(50);
    await check(`ownedChild().hasAttribute('data-panel-owner-suspended') && ownedDetail().hasAttribute('data-panel-owner-suspended') && ownedDetail().hasAttribute('open') && ownedChild().firstChild===retainedOwned`,`${width}: addon owner hide suspends mounted descendants and preserves their state`);
    await evaluate(`ownedPanel('owner-root').restore();`);await delay(350);
    await check(`!ownedDetail().hasAttribute('data-panel-owner-suspended') && ownedChild().firstChild===retainedOwned`,`${width}: addon owner restoration revives existing content`);
    await evaluate(`window.badOwned=structuredClone(ownedManifest);badOwned.features[0].type='flyout';badOwned.features[0].placement='left';badOwned.features[0].owner={featureId:'owner-detail'};window.ownedRejected=false;try{ownedRuntime.update(badOwned)}catch{ownedRejected=true}`);
    await check(`ownedRejected && ownedChild().firstChild===retainedOwned`,`${width}: circular addon update rejects before replacing mounted content`);
    await evaluate(`window.retiredOwned=ownedChild();ownedManifest.features[1].placement='right';ownedManifest.features[1].owner.depth=180;ownedRuntime.update(ownedManifest);ownedPanel('owner-root').move(innerWidth-ownedPanel('owner-root').offsetWidth,16);`);await delay(350);
    await check(`ownedChild().hasAttribute('data-panel-owner-no-space') && !ownedChild().tabElement.inert && ownedChild().tabElement.getBoundingClientRect().right<=innerWidth+1 && !retiredOwned.isConnected && !retiredOwned.hasAttribute('data-panel-owned')`,`${width}: addon no-space retains a reachable tab and update releases retired ownership`);
    await evaluate(`ownedPanel('owner-root').move(0,16);ownedPanel('owner-root').resize(160,200);`);await delay(350);
    await check(`!ownedChild().hasAttribute('data-panel-owner-no-space') && ownedChild().offsetWidth===180 && ownedRuntime.manifest.features[1].owner.depth===180`,`${width}: constrained addon depth recovers from configured dimensions`);
    await evaluate(`window.disposedOwned=ownedChild();ownedRuntime.dispose();`);await delay(50);
    await check(`!document.querySelector('[data-panel-base-embed]') && !disposedOwned.hasAttribute('data-panel-owned') && !disposedOwned.style.getPropertyValue('--owned-x')`,`${width}: addon disposal clears owner tracking and geometry projection`);
  }
  }
  }
  if(imageErrors.length)throw Error(imageErrors.join('\n'));
  if(requests.some(url=>!url.startsWith(origin)&&!url.startsWith(cdn)&&!url.startsWith('blob:')&&!imageFixtureURLs.has(url)))throw Error('Unexpected external request');
  console.log('PASS network contains only owned fixtures and explicitly intercepted image references; no real provider/commerce requests');
  console.log('Embed browser acceptance passed. Synthetic host only; no commerce or external installation.');
} finally {
  socket?.close();if(chrome){chrome.kill('SIGTERM');if(chrome.exitCode===null)await once(chrome,'exit');}
  await Promise.all([new Promise(r=>assets.close(r)),new Promise(r=>host.close(r))]);await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200});await rm(packageRoot,{recursive:true,force:true});
}
