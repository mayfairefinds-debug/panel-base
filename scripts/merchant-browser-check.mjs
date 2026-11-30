import { exerciseNotePointers, exerciseNoteBoardApp } from './note-structure-scenarios.mjs';
import { exerciseSessionCollections } from './session-collection-scenarios.mjs';
import { exerciseConditionalCalculations } from './conditional-calculation-scenarios.mjs';
import { exerciseConditionalSubscriptions } from './conditional-subscription-scenarios.mjs';
import { exerciseCollectionActions } from './collection-action-scenarios.mjs';
// Optional development check: installed Chrome + Node's native WebSocket, no packages.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.env.BASE_URL || 'http://127.0.0.1:4174';
const merchant = process.env.MERCHANT_URL || 'http://127.0.0.1:4173';
const originFor = path => /^(merchant|browser-proof)/.test(path) ? merchant : base;
if (!globalThis.WebSocket) throw new Error('This optional check needs Node with native WebSocket support.');
const profile = await mkdtemp(join(tmpdir(), 'merchant-browser-'));
const chrome = spawn(process.env.BASE_BROWSER_EXECUTABLE || 'google-chrome', [
  '--headless', '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required',
  '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
let startupError, socket;
const failures = [];
chrome.once('error', error => startupError = error);
const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const pending = new Map(); let sequence = 0;
let browserErrors = [];
function command(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timed out: ${method}`)); }, 30000);
    pending.set(id, { resolve: result => { clearTimeout(timer); resolve(result); }, reject: error => { clearTimeout(timer); reject(error); } });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
try {
  let port;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (startupError) throw startupError;
    if (chrome.exitCode !== null) throw new Error(`Chrome exited ${chrome.exitCode}`);
    try { port = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); break; } catch { await delay(100); }
  }
  if (!port) throw new Error('Chrome did not expose its debugging endpoint');
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data), waiter = pending.get(message.id);
    if(process.env.BASE_CHECK_TRACE&&message.method==='Page.javascriptDialogOpening'){console.log('DIALOG:'+message.params.message);command('Page.handleJavaScriptDialog',{accept:false}).catch(()=>{});}
    if(process.env.BASE_CHECK_TRACE&&message.method==='Runtime.consoleAPICalled'&&message.params.args?.[0]?.value?.startsWith('CHECK:'))console.log(message.params.args[0].value);
    if (message.method === 'Runtime.exceptionThrown') browserErrors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') browserErrors.push(message.params.entry.text);
    if (waiter) { pending.delete(message.id); message.error ? waiter.reject(new Error(message.error.message)) : waiter.resolve(message.result); }
  });
  await command('Page.enable'); await command('Runtime.enable'); await command('Log.enable');
  for (const [width, height] of (process.env.BASE_CHECK_SIZES?process.env.BASE_CHECK_SIZES.split(',').map(value=>{const pair=value.split('x').map(Number);if(pair.length!==2||pair.some(size=>!Number.isInteger(size)||size<240||size>5000))throw Error('Invalid check viewport');return pair;}):[[1440,1000],[390,844]])) {
    await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    const paths = process.env.BASE_CHECK_PATHS ? process.env.BASE_CHECK_PATHS.split(',') : width === 1440 ? ['panel-tools-checks.html','merchant-queue-checks.html','browser-proof-checks.html','panel-layout-checks.html', 'library-checks.html', 'atom-checks.html', 'verify.html', 'notes-checks.html', 'input-checks.html', 'merchant-checks.html', 'merchant-workflow-checks.html', 'merchant-inventory-checks.html', 'merchant-shows-checks.html', 'merchant-connections-checks.html','merchant-whatnot-checks.html','merchant-collection-checks.html','merchant-session-checks.html'] : ['panel-tools-checks.html','merchant-queue-checks.html','browser-proof-checks.html','panel-layout-checks.html', 'merchant-checks.html', 'merchant-workflow-checks.html', 'merchant-inventory-checks.html', 'merchant-shows-checks.html', 'merchant-connections-checks.html','merchant-whatnot-checks.html','merchant-collection-checks.html','merchant-session-checks.html'];
    for (const path of paths) {
      browserErrors = [];
      await command('Page.navigate', { url: `${originFor(path)}/${path}${['panel-layout-checks.html','panel-tools-checks.html'].includes(path) ? '?native-pointer=1' : path === 'merchant-commercial-checks.html' ? '?commercial-preview=1' : path === 'merchant-layout-checks.html' ? '?compact-preview=1' : path === 'notes-checks.html' ? '?note-pointer=1' : path === 'merchant-checks.html' ? '?photo-preview=1' : path === 'merchant-workflow-checks.html' ? '?workflow-preview=1' : path === 'merchant-inventory-checks.html' ? '?inventory-preview=1' : path === 'merchant-shows-checks.html' ? '?shows-preview=1' : ''}` });
      if(process.env.BASE_CHECK_TRACE)await evaluate('history.replaceState(null,"",location.href+(location.search?"&":"?")+"trace=1")');
      await command('Page.bringToFront');
      let title = '', photoCaptured = false;
      for (let attempt = 0; attempt < 400; attempt++) {
        await delay(150);
        const state = await evaluate('({title:document.title,path:location.pathname})');
        if (state.path !== `/${path}`) continue;
        if (browserErrors.some(error => /Failed to load module script|strict MIME|TypeError:|ReferenceError:|SyntaxError:/.test(error))) break;
        if(path==='merchant-commercial-checks.html'&&!photoCaptured&&await evaluate('document.documentElement.dataset.commercialPreviewReady === "true"')){
          photoCaptured=true;await mkdir(new URL('../.local/browser/',import.meta.url),{recursive:true});
          const frame=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/merchant-tokens-${width}.png`,import.meta.url),Buffer.from(frame.data,'base64'));
          await evaluate('document.documentElement.dataset.commercialPreviewContinue="pass"');
        }
        if(path==='merchant-layout-checks.html'&&!photoCaptured&&await evaluate('document.documentElement.dataset.compactPreviewReady === "true"')){
          photoCaptured=true;
          try{
            await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
            await delay(350);const point=await evaluate('window.compactNativeSetup()');
            if(point){
              await command('Page.bringToFront');const titlePoint=await evaluate('window.compactTitlePoint()');await command('Input.dispatchMouseEvent',{type:'mousePressed',...titlePoint,button:'left',clickCount:1});await command('Input.dispatchMouseEvent',{type:'mouseReleased',...titlePoint,button:'left',clickCount:1});await evaluate('window.compactNativeSetup()');
              await command('Input.insertText',{text:'Native retained draft'});await command('Input.dispatchMouseEvent',{type:'mouseMoved',x:5,y:5});await delay(250);
              if(process.env.BASE_NATIVE_COMPACT)await command('Input.dispatchMouseEvent',{type:'mouseMoved',...point});else await evaluate('window.compactShowPreview()');await delay(450);
              const state=await evaluate('window.compactNativeState()');
              if(state.text!=='Native retained draft'||!state.focused||!state.preview||!state.previewText.includes('Blue pendant')||state.writes)throw Error('Native hover changed draft/focus or failed to preview: '+JSON.stringify({point,...state}));
              if(process.env.BASE_NATIVE_COMPACT)await command('Input.dispatchMouseEvent',{type:'mouseMoved',...await evaluate('window.compactPreviewPoint()')});else await evaluate('window.compactEnterPreview()');await delay(200);
              if(!(await evaluate('window.compactNativeState()')).preview)throw Error('Pointer transfer closed preview');
              await mkdir(new URL('../.local/browser/',import.meta.url),{recursive:true});
              const overlay=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/merchant-compact-hover-${width}.png`,import.meta.url),Buffer.from(overlay.data,'base64'));
              if(process.env.BASE_NATIVE_COMPACT){await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});}else await evaluate('window.compactDismissPreview()');
              await delay(50);if((await evaluate('window.compactNativeState()')).preview)throw Error('Escape did not restore selected item: '+JSON.stringify(await evaluate('window.compactNativeState()')));
            }else await evaluate('document.querySelector("#merchant-item-viewer").scrollIntoView({block:"start"})');
            await mkdir(new URL('../.local/browser/',import.meta.url),{recursive:true});
            const frame=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/merchant-compact-${width}.png`,import.meta.url),Buffer.from(frame.data,'base64'));
            await evaluate('document.documentElement.dataset.compactPreviewContinue="pass"');
          }catch(error){await evaluate(`document.documentElement.dataset.compactPreviewContinue="fail";document.documentElement.dataset.compactPreviewError=${JSON.stringify(error.message)}`);}
        }
        if(path==='notes-checks.html'&&!photoCaptured&&await evaluate('document.documentElement.dataset.notePointerReady === "true"')) {
          photoCaptured=true; await exerciseNotePointers({command,evaluate,delay});
        }
        if(path==='panel-tools-checks.html'&&!photoCaptured&&await evaluate('document.documentElement.dataset.groupPointerReady === "true"')){
          photoCaptured=true;try{
          await evaluate('window.groupTabsNativeSetup()');await delay(150);const tabPoint=await evaluate('window.groupTabsNativePoint()');
          await command('Input.dispatchMouseEvent',{type:'mouseMoved',...tabPoint});
          await command('Input.dispatchMouseEvent',{type:'mousePressed',...tabPoint,button:'left',clickCount:1});
          await command('Input.dispatchMouseEvent',{type:'mouseReleased',...tabPoint,button:'left',clickCount:1});await delay(100);
          let tabState=await evaluate('window.groupTabsNativeState()');if(tabState.active!=='chart'||tabState.visible!==1)throw Error('Native tab click failed: '+JSON.stringify(tabState));
          await command('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});
          await command('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});await delay(100);
          tabState=await evaluate('window.groupTabsNativeState()');if(tabState.active!=='editor'||tabState.focused!=='editor'||tabState.visible!==1||tabState.draft!=='Unsaved generic text')throw Error('Native keyboard tab switch failed: '+JSON.stringify(tabState));
          await mkdir(new URL('../.local/browser/',import.meta.url),{recursive:true});
          const tabsCapture=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/panel-tabs-${width}.png`,import.meta.url),Buffer.from(tabsCapture.data,'base64'));
          await evaluate('window.groupTabsNativeCleanup()');
          await evaluate('window.groupPointerSetup()');await delay(200);const point=await evaluate('window.groupPointerPoint()'),before=await evaluate('window.groupPointerState()');await command('Input.dispatchMouseEvent',{type:'mouseMoved',...point});await command('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});await command('Input.dispatchMouseEvent',{type:'mouseMoved',x:point.x+20,y:point.y+10,button:'left',buttons:1});await delay(100);await command('Input.dispatchMouseEvent',{type:'mouseReleased',x:point.x+20,y:point.y+10,button:'left',clickCount:1});await delay(100);const after=await evaluate('window.groupPointerState()');if(after.first-before.first!==20||after.second-before.second!==20||after.y-before.y!==10)throw Error('Locked pointer movement changed relative positions');await evaluate('document.documentElement.dataset.groupPointerDone="pass"');}catch(error){await evaluate(`document.documentElement.dataset.groupPointerDone="fail";document.documentElement.dataset.groupPointerError=${JSON.stringify(error.message)}`);}
        }
        if(path==='panel-tools-checks.html'&&await evaluate('document.documentElement.dataset.ownedPointerReady === "true" && !document.documentElement.dataset.ownedPointerDone')){
          try{
            const dragOwned=async(kind,dx,dy)=>{const point=await evaluate(`window.ownedNativePoint('${kind}')`);await command('Input.dispatchMouseEvent',{type:'mouseMoved',...point});await command('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});await command('Input.dispatchMouseEvent',{type:'mouseMoved',x:point.x+dx,y:point.y+dy,button:'left',buttons:1});await delay(120);await command('Input.dispatchMouseEvent',{type:'mouseReleased',x:point.x+dx,y:point.y+dy,button:'left',clickCount:1});await delay(200);};
            let before=await evaluate('window.ownedNativeState()');await dragOwned('move',20,10);let after=await evaluate('window.ownedNativeState()');
            if(after.x-before.x!==20||after.y-before.y!==10||after.childY-before.childY!==10||after.nestedY-before.nestedY!==10)throw Error('Native owner movement lost descendants: '+JSON.stringify({before,after}));
            before=after;await dragOwned('resize',10,0);after=await evaluate('window.ownedNativeState()');if(after.width-before.width!==10)throw Error('Native owner resize failed');
            const clickOwnedTab=async()=>{const point=await evaluate("window.ownedNativePoint('tab')");if(width===390){await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}else{await command('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});await command('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});}await delay(250);};
            await clickOwnedTab();after=await evaluate('window.ownedNativeState()');if(after.childOpen||!after.suspended||!after.nestedOpen)throw Error('Native tab close lost suspended child state: '+JSON.stringify(after));
            await clickOwnedTab();after=await evaluate('window.ownedNativeState()');if(!after.childOpen||after.suspended||!after.nestedOpen)throw Error('Native tab reopening did not restore descendants');
            const shot=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/panel-owned-${width}.png`,import.meta.url),Buffer.from(shot.data,'base64'));
            await evaluate('window.ownedNativeFocus()');await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await delay(150);
            after=await evaluate('window.ownedNativeState()');if(after.nestedOpen||!after.childOpen)throw Error('Native Escape closed owner before active child');
            await dragOwned('detach',20,10);after=await evaluate('window.ownedNativeState()');if(after.attached||after.draft!=='Keep this draft')throw Error('Native tear-off lost ownership cleanup or draft');
            await evaluate('document.documentElement.dataset.ownedPointerDone="pass"');
          }catch(error){await evaluate(`document.documentElement.dataset.ownedPointerDone="fail";document.documentElement.dataset.ownedPointerError=${JSON.stringify(error.message)}`);}
        }
        if(path==='panel-layout-checks.html'&&!photoCaptured&&await evaluate('document.documentElement.dataset.panelPointerReady === "true"')){
          photoCaptured=true;
          try{
            for(const [kind,edges]of [['resize',['n','ne','e','se','s','sw','w','nw']],['detach',['left','right','top','bottom']]])for(const edge of edges){
              await evaluate(`window.panelPointerSetup(${JSON.stringify(kind)},${JSON.stringify(edge)})`);await delay(350);
              const point=await evaluate(`window.panelPointerPoint(${JSON.stringify(kind)},${JSON.stringify(edge)})`),before=await evaluate('window.panelPointerState()');
              const target=kind==='resize'?{x:point.x+(edge.includes('w')?-10:edge.includes('e')?10:0),y:point.y+(edge.includes('n')?-10:edge.includes('s')?10:0)}:await evaluate('(()=>{const r=document.querySelector("#fixture>div").getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+170};})()');
              await command('Input.dispatchMouseEvent',{type:'mouseMoved',...point});await command('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
              for(let step=1;step<=4;step++){await command('Input.dispatchMouseEvent',{type:'mouseMoved',x:point.x+(target.x-point.x)*step/4,y:point.y+(target.y-point.y)*step/4,button:'left',buttons:1});await delay(20);}
              await command('Input.dispatchMouseEvent',{type:'mouseReleased',...target,button:'left',clickCount:1});await delay(60);
              const after=await evaluate('window.panelPointerState()');
              if(kind==='detach'&&after.edge)throw Error(`Native ${edge} tear-off stayed docked`);
              if(kind==='resize'&&(/[ew]/.test(edge)&&after.w<=before.w||/[ns]/.test(edge)&&after.h<=before.h))throw Error(`Native ${edge} resize did not grow`);
              if(after.value!=='Unsaved value')throw Error('Native gesture lost draft');
            }
            await evaluate('document.documentElement.dataset.panelPointerDone="pass"');
          }catch(error){await evaluate(`document.documentElement.dataset.panelPointerError=${JSON.stringify(error.message)};document.documentElement.dataset.panelPointerDone="fail"`);}
        }
        if(path==='merchant-inventory-checks.html'&&await evaluate('document.documentElement.dataset.queueFlyoutPreviewReady==="true"&&!document.documentElement.dataset.queueFlyoutPreviewContinue')){
          const capture=await command('Page.captureScreenshot',{format:'png'});await mkdir(new URL('../.local/browser/',import.meta.url),{recursive:true});await writeFile(new URL(`../.local/browser/queue-flyout-${width}.png`,import.meta.url),Buffer.from(capture.data,'base64'));await evaluate('document.documentElement.dataset.queueFlyoutPreviewContinue="true"');
        }
        if (path === 'merchant-checks.html' && !photoCaptured && await evaluate('document.documentElement.dataset.photoPreviewReady === "true"')) {
          // The earlier synthetic invalid-form check can leave Chrome's validation UI active.
          await command('Page.bringToFront');
          await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
          await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
          for(let readyAttempt=0;readyAttempt<100;readyAttempt++){
            if(await evaluate(`document.querySelector('[data-merchant=photos]')?.getAttribute('aria-busy')==='false'&&document.querySelector('[data-merchant=photos] img')?.naturalWidth>0`))break;
            await delay(20);
          }
          await evaluate(`document.querySelector('select[aria-label="Photo version"]').focus()`);
          await command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 });
          await command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 });
          for (let imageAttempt = 0; imageAttempt < 50; imageAttempt++) {
            if (await evaluate('document.querySelector("[data-merchant=photos] figcaption")?.textContent.startsWith("AI version") && document.querySelector("[data-merchant=photos] img")?.naturalWidth > 0')) break;
            await delay(20);
          }
          if (!await evaluate('document.querySelector("[data-merchant=photos] figcaption")?.textContent.startsWith("AI version")')) throw new Error('Native keyboard photo-version selection failed: '+JSON.stringify(await evaluate(`({focused:document.hasFocus(),value:[...document.querySelectorAll('select')].find(n=>n.getAttribute('aria-label')==='Photo version')?.value,active:document.activeElement?.outerHTML.slice(0,150)})`)));
          await evaluate('document.querySelector("[data-merchant=photos] figure").scrollIntoView({block:"center"})');
          const capture = await command('Page.captureScreenshot', { format: 'png' });
          await mkdir(new URL('../.local/browser/', import.meta.url), { recursive: true });
          await writeFile(new URL(`../.local/browser/merchant-photos-${width === 1440 ? 'desktop' : 'mobile'}.png`, import.meta.url), Buffer.from(capture.data, 'base64'));
          await evaluate('document.documentElement.dataset.photoPreviewContinue = "true"');
          photoCaptured = true;
        }
        if (path === 'merchant-workflow-checks.html' && !photoCaptured && await evaluate('document.documentElement.dataset.workflowPreviewReady === "true"')) {
          await evaluate(`document.querySelector('#merchant-input [role=tab][aria-selected=true]').focus()`);
          for (const [key, code] of [['ArrowLeft', 37], ['ArrowRight', 39]]) {
            await command('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
            await command('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
          }
          if (!await evaluate(`document.querySelector('#merchant-input [role=tab][aria-selected=true]')?.textContent === 'Earrings'`)) throw new Error('Native keyboard intake-tab selection failed');
          await evaluate(`document.querySelector('#merchant-input input[aria-label="Paid each ($)"]').scrollIntoView({block:'center'})`);
          const capture = await command('Page.captureScreenshot', { format: 'png' });
          await mkdir(new URL('../.local/browser/', import.meta.url), { recursive: true });
          await writeFile(new URL(`../.local/browser/merchant-intake-${width === 1440 ? 'desktop' : 'mobile'}.png`, import.meta.url), Buffer.from(capture.data, 'base64'));
          await evaluate('document.documentElement.dataset.workflowPreviewContinue = "true"');
          photoCaptured = true;
        }
        title = state.title;
        if(path==='merchant-inventory-checks.html'&&!photoCaptured&&await evaluate('document.documentElement.dataset.inventoryPreviewReady === "true"')){
          await evaluate(`document.querySelector('#merchant-inventory').scrollIntoView({block:"start"})`);
          const capture=await command('Page.captureScreenshot',{format:'png'});
          await mkdir(new URL('../.local/browser/',import.meta.url),{recursive:true});
          await writeFile(new URL(`../.local/browser/merchant-inventory-${width}.png`,import.meta.url),Buffer.from(capture.data,'base64'));
          await evaluate('document.querySelector("#merchant-item-viewer").scrollIntoView({block:"start"})');
          const viewerCapture=await command('Page.captureScreenshot',{format:'png'});
          await writeFile(new URL(`../.local/browser/merchant-item-viewer-${width}.png`,import.meta.url),Buffer.from(viewerCapture.data,'base64'));
          await evaluate('document.documentElement.dataset.inventoryPreviewContinue="true"');photoCaptured=true;
        }
        if(path==='merchant-shows-checks.html'&&!photoCaptured&&await evaluate('document.documentElement.dataset.showsPreviewReady === "true"')){
          await evaluate(`document.querySelector('#merchant-shows').scrollIntoView({block:"start"})`);
          const capture=await command('Page.captureScreenshot',{format:'png'});
          await mkdir(new URL('../.local/browser/',import.meta.url),{recursive:true});
          await writeFile(new URL(`../.local/browser/merchant-shows-${width}.png`,import.meta.url),Buffer.from(capture.data,'base64'));
          await evaluate('document.documentElement.dataset.showsPreviewContinue="true"');photoCaptured=true;
        }
        if (/^(PASS|FAIL)/.test(title) || /\d+ passed.*\d+ failed/.test(title)) break;
      }
      if (/^FAIL/.test(title) || !(/^PASS/.test(title) || /\b0 failed\b/.test(title))) {
        const details = await evaluate("[...document.querySelectorAll('li')].map(node=>node.textContent).filter(text=>text.startsWith('FAIL'))");
        failures.push(`${path}: ${title}\n${details.join('\n')}\n${browserErrors.join('\n')}`);
      }
      console.log(`${width}px ${title}`);
      if(path==='library-checks.html'&&/^PASS/.test(title)){
        try{await exerciseSessionCollections({command,evaluate,delay,width});}catch(error){failures.push(error.stack||error.message);}
        try{await exerciseConditionalCalculations({command,evaluate,delay,width});}catch(error){failures.push(error.stack||error.message);}
        try{await exerciseConditionalSubscriptions({command,evaluate,delay,width});}catch(error){failures.push(error.stack||error.message);}
        try{await exerciseCollectionActions({command,evaluate,delay,width});}catch(error){failures.push(error.stack||error.message);}
      }
    }
    if(paths.includes('notes-checks.html')) {
      await exerciseNoteBoardApp({command,evaluate,delay,base});
      console.log(`${width}px PASS Notes app capture, board, reload and overflow`);
      await evaluate('document.querySelector("#show-note-board").click()'); await delay(250);
      const screenshot = await command('Page.captureScreenshot',{format:'png'});
      await mkdir(new URL('../.local/browser/',import.meta.url),{recursive:true});
      await writeFile(new URL(`../.local/browser/note-board-${width}.png`,import.meta.url),Buffer.from(screenshot.data,'base64'));
    }
    if(process.env.BASE_CHECK_ONLY==='1') continue;
    await command('Page.navigate', { url: `${merchant}/merchant.html` });
    await command('Page.bringToFront');
    for (let attempt = 0; attempt < 100; attempt++) { if (await evaluate('document.documentElement.dataset.merchantReady === "true"')) break; await delay(100); }
    if (!await evaluate('document.documentElement.dataset.merchantReady === "true"')) throw new Error('Merchant workspace did not start');
    if (!await evaluate('document.documentElement.scrollWidth <= innerWidth + 1')) throw new Error('Merchant page overflows');
    const screenshot = await command('Page.captureScreenshot', { format: 'png' });
    await mkdir(new URL('../.local/browser/', import.meta.url), { recursive: true });
    await writeFile(new URL(`../.local/browser/merchant-signin-${width === 1440 ? 'desktop' : 'mobile'}.png`, import.meta.url), Buffer.from(screenshot.data, 'base64'));
    // Keep callback-page navigation out of a later viewport's native control checks.
    if(paths.includes('merchant-commercial-checks.html')&&process.env.BASE_CHECK_SIZES&&!process.env.BASE_CHECK_SIZES.includes(',')){
      await evaluate('[...document.querySelectorAll("button")].find(node=>node.textContent==="Forgot password?").click()');
      if(!await evaluate(`Boolean(document.querySelector('form[aria-label="Recover account"]'))`))throw Error('Recovery request form did not open');
      let frame=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/merchant-recovery-request-${width}.png`,import.meta.url),Buffer.from(frame.data,'base64'));
      await command('Page.navigate',{url:`${merchant}/merchant.html?recovery=1&code=synthetic-recovery-code`});
      for(let attempt=0;attempt<100;attempt++){if(await evaluate(`Boolean(document.querySelector('form[aria-label="Reset password"]'))`))break;await delay(50);}
      if(!await evaluate(`Boolean(document.querySelector('form[aria-label="Reset password"]'))&&!location.search.includes('code=')`))throw Error('Recovery callback did not strip the code and show reset');
      if(!await evaluate('document.documentElement.scrollWidth<=innerWidth+1'))throw Error('Recovery entry overflows');
      frame=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/browser/merchant-recovery-reset-${width}.png`,import.meta.url),Buffer.from(frame.data,'base64'));
      console.log(`${width}px PASS Merchant recovery request/callback entry (no mail or reset sent)`);
    }

  }
} finally {
  socket?.close();
  for (const waiter of pending.values()) waiter.reject(new Error('Browser check ended'));
  chrome.kill();
  await delay(200);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
if (failures.length) throw new Error(failures.join('\n'));
