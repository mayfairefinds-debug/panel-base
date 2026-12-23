// Optional real-browser review of the Base product composition; isolated profile.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const origin=process.env.BASE_URL||'http://127.0.0.1:4174';
const profile=await mkdtemp(join(tmpdir(),'base-product-'));
const chrome=spawn(process.env.BASE_BROWSER_EXECUTABLE||'google-chrome',['--headless','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:['ignore','ignore','pipe']});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const pending=new Map();let socket,sequence=0,startupError;const errors=[];
chrome.on('error',error=>startupError=error);
function command(method,params={}){return new Promise((resolve,reject)=>{const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error(`Timed out: ${method}`));},20000);pending.set(id,{resolve:value=>{clearTimeout(timer);resolve(value);},reject:error=>{clearTimeout(timer);reject(error);}});socket.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const result=await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value;}
async function waitFor(expression){for(let n=0;n<150;n++){if(await evaluate(expression))return;await delay(100);}throw Error(`Not ready: ${expression}; errors: ${errors.join('; ')}`);}
async function check(expression,label){if(!await evaluate(expression))throw Error(label);console.log(`PASS ${label}`);}
const captures=new URL('../.local/browser/',import.meta.url);
async function capture(name){await mkdir(captures,{recursive:true});const frame=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(new URL(name,captures),Buffer.from(frame.data,'base64'));}
try{
 let port;
 for(let n=0;n<100;n++){if(startupError)throw startupError;if(chrome.exitCode!==null)throw Error('Chrome exited');try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break;}catch{await delay(100);}}
 if(!port)throw Error('Chrome debugging endpoint unavailable');
 const target=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();socket=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
 socket.addEventListener('message',event=>{const message=JSON.parse(event.data),waiter=pending.get(message.id);if(waiter){pending.delete(message.id);message.error?waiter.reject(Error(message.error.message)):waiter.resolve(message.result);}if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);});
 await command('Page.enable');await command('Runtime.enable');
 for(const [width,height]of [[1440,1000],[390,844]]){
  await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  await command('Page.navigate',{url:origin+'/'});
  await waitFor('document.querySelector("#startup-status")?.hidden && document.querySelector("#atom-sample-display strong")');
  await evaluate('document.querySelector("#reset").click()');await delay(400);
  await check('document.querySelector("#user-functions").hidden',`${width}: Layout retains default hidden extension panel`);
  await check('document.querySelector("#about-base h1").textContent==="Build your kind of website." && document.querySelector("#atom-sample-display strong").textContent==="64"',`${width}: free capability and real atom panels`);
  await evaluate('document.querySelector("#workspace").scrollTop=0;window.scrollTo(0,0)');
  await check('(()=>{const p=document.querySelector("#about-base"),h=p.querySelector("h1").getBoundingClientRect();return h.top>=0&&h.bottom<=innerHeight&&p.compareDocumentPosition(document.querySelector("#welcome"))&Node.DOCUMENT_POSITION_FOLLOWING;})()',`${width}: starter offer visible before sample sales`);
  await evaluate('document.querySelector("[data-open=purchase-panel]").click()');
  await waitFor('!document.querySelector("#purchase-panel").hasAttribute("aria-busy")');
  await check('!document.querySelector("#purchase-panel").hidden && document.querySelector("#purchase-panel h2").textContent==="Support the project"',`${width}: support panel opens with donation content`);
  await evaluate('document.querySelector("#purchase-panel").hidden=true');
  // Explicit fixture adapter: no fixture purchase reaches Shopify or unlocks files.
  await evaluate(`(async()=>{
    const {mountPurchasePanel}=await import('./purchase.js');
    const {createShopifyStorefront}=await import('./platform/shopify-storefront.js');
    const panel=document.createElement('base-panel');panel.id='purchase-browser-fixture';panel.style.cssText='--x:50px;--y:80px;--w:400px;--h:560px';panel.innerHTML='<div class="section-content purchase-content"><span data-purchase-status></span><span data-purchase-price></span><button data-purchase-buy disabled>Buy</button><button data-purchase-refresh>Refresh</button><a data-purchase-checkout target="_blank" hidden>Checkout</a></div>';document.querySelector('#workspace').append(panel);
    window.shopFixture={panel,mode:'draft',carts:0,reads:0,startUrl:location.href};
    const fetcher=async(url,options)=>{
      const body=JSON.parse(options.body);await new Promise(r=>setTimeout(r,80));
      if(body.query.startsWith('query')){shopFixture.reads++;return new Response(JSON.stringify({data:{product:shopFixture.mode==='draft'?null:{id:'gid://shopify/Product/1',variants:{nodes:[{id:'gid://shopify/ProductVariant/2',availableForSale:shopFixture.mode!=='sold-out',price:{amount:'19.00',currencyCode:'USD'}}]}}}}));}
      shopFixture.carts++;if(shopFixture.mode==='failure')return new Response('fixture failure',{status:503});
      return new Response(JSON.stringify({data:{cartCreate:{cart:{checkoutUrl:'https://fixture.myshopify.com/checkouts/example',totalQuantity:1,lines:{nodes:[{quantity:1,merchandise:{id:'gid://shopify/ProductVariant/2'}}]}},userErrors:[],warnings:[]}}}));
    };
    shopFixture.view=mountPurchasePanel(panel,{storefront:createShopifyStorefront({shop:'fixture.myshopify.com',fetcher}),productId:'gid://shopify/Product/1',variantId:'gid://shopify/ProductVariant/2',deliveryReady:true});
    shopFixture.view.load();
  })()`);
  await waitFor('!shopFixture.panel.hasAttribute("aria-busy")');
  await check('shopFixture.panel.querySelector("[data-purchase-buy]").disabled && shopFixture.panel.textContent.includes("not available to purchase yet")',`${width}: fixture unpublished product stays unavailable`);
  await evaluate('shopFixture.mode="sold-out";shopFixture.panel.querySelector("[data-purchase-refresh]").click()');await waitFor('!shopFixture.panel.hasAttribute("aria-busy")');
  await check('shopFixture.panel.querySelector("[data-purchase-buy]").disabled && shopFixture.panel.textContent.includes("currently unavailable")',`${width}: fixture sold-out variant cannot create checkout`);
  await evaluate('shopFixture.mode="ready";shopFixture.panel.querySelector("[data-purchase-refresh]").click()');
  await check('shopFixture.panel.querySelector("[data-purchase-buy]").disabled && shopFixture.panel.querySelector("[data-purchase-refresh]").disabled',`${width}: availability loading disables duplicate actions`);
  await waitFor('!shopFixture.panel.hasAttribute("aria-busy")');
  await check('!shopFixture.panel.querySelector("[data-purchase-buy]").disabled && shopFixture.panel.querySelector("[data-purchase-price]").textContent.includes("19.00")',`${width}: fixture published product shows provider price and enables preparation`);
  await evaluate('shopFixture.panel.querySelector("[data-purchase-buy]").click();shopFixture.panel.querySelector("[data-purchase-buy]").click()');
  await waitFor('!shopFixture.panel.hasAttribute("aria-busy")');
  await check('shopFixture.carts===1 && !shopFixture.panel.querySelector("[data-purchase-checkout]").hidden && shopFixture.panel.querySelector("[data-purchase-checkout]").href==="https://fixture.myshopify.com/checkouts/example" && shopFixture.panel.querySelector("[data-purchase-checkout]").target==="_blank" && location.href===shopFixture.startUrl',`${width}: duplicate click creates one fixture cart and explicit checkout link keeps workspace open`);
  await evaluate('shopFixture.panel.querySelector("[data-purchase-refresh]").click()');
  await check('shopFixture.panel.querySelector("[data-purchase-checkout]").hidden && !shopFixture.panel.querySelector("[data-purchase-checkout]").hasAttribute("href")',`${width}: refresh clears previous cart link immediately`);
  await waitFor('!shopFixture.panel.hasAttribute("aria-busy")');
  await evaluate('shopFixture.mode="failure";shopFixture.panel.querySelector("[data-purchase-buy]").click()');await waitFor('!shopFixture.panel.hasAttribute("aria-busy")');
  await check('shopFixture.panel.querySelector("[data-purchase-checkout]").hidden && shopFixture.panel.querySelector("[data-purchase-buy]").disabled && !shopFixture.panel.querySelector("[data-purchase-refresh]").disabled && shopFixture.panel.textContent.includes("could not be reached")',`${width}: fixture failure stays on page with explicit retry and no stale link`);
  await evaluate('shopFixture.mode="ready";shopFixture.panel.querySelector("[data-purchase-refresh]").click()');await waitFor('!shopFixture.panel.hasAttribute("aria-busy")');
  await evaluate('shopFixture.panel.scrollIntoView({block:"center"})');
  await check('document.documentElement.scrollWidth<=innerWidth && shopFixture.panel.querySelector(".section-content").scrollWidth<=shopFixture.panel.querySelector(".section-content").clientWidth+1',`${width}: purchase content fits the panel`);
  await capture(`base-product-purchase-${width}.png`);
  await evaluate('shopFixture.view.load();shopFixture.view.dispose();shopFixture.before=shopFixture.panel.querySelector("[data-purchase-status]").textContent');await delay(150);
  await check('shopFixture.panel.querySelector("[data-purchase-status]").textContent===shopFixture.before && shopFixture.panel.querySelector("[data-purchase-buy]").disabled',`${width}: disposal prevents late shop response from changing panel`);
  await evaluate('shopFixture.panel.remove();delete window.shopFixture');
  await evaluate('document.querySelector("#atom-showcase").scrollIntoView({block:"center"})');
  await check('document.documentElement.scrollWidth<=innerWidth && document.querySelector("#atom-showcase .section-content").scrollWidth<=document.querySelector("#atom-showcase .section-content").clientWidth+1',`${width}: no horizontal overflow`);
  await capture(`base-product-atoms-${width}.png`);
  await evaluate('window.sampleForm=document.querySelector("#atom-sample-form");sampleForm.elements.label.value="Handcrafted sample";sampleForm.elements.progress.value="83"');
  await check('document.querySelector("#atom-sample-display strong").textContent==="64"',`${width}: draft waits for Apply`);
  await evaluate('sampleForm.requestSubmit()');
  await check('document.querySelector("#atom-sample-display strong").textContent==="83" && document.querySelector("#atom-sample-display progress").value===83 && document.querySelector("#atom-sample-display").textContent.includes("Handcrafted sample")',`${width}: Apply updates shared displays`);
  await evaluate('sampleForm.elements.label.value="";sampleForm.requestSubmit()');
  await check('!sampleForm.checkValidity() && document.querySelector("#atom-sample-display strong").textContent==="83"',`${width}: native invalid form preserves display`);
  await evaluate('sampleForm.elements.label.value="   ";sampleForm.requestSubmit()');
  await check('document.querySelector("#atom-sample-feedback").value.includes("Enter a label") && document.querySelector("#atom-sample-display strong").textContent==="83"',`${width}: whitespace validation preserves display`);
  await evaluate('sampleForm.elements.label.value="Retained draft";window.samplePanel=document.querySelector("#atom-showcase");samplePanel.minimize();samplePanel.restore();samplePanel.dock("right");samplePanel.toggle()');await delay(350);
  await check('sampleForm===document.querySelector("#atom-sample-form") && sampleForm.elements.label.value==="Retained draft" && document.querySelector("#atom-sample-display strong").textContent==="83"',`${width}: minimize and docking retain exact form and draft`);
  await evaluate('samplePanel.dock("floating");document.querySelector("#note").value="Product review retained note";document.querySelector("#note").dispatchEvent(new Event("input",{bubbles:true}))');
  await command('Page.reload');await waitFor('document.querySelector("#startup-status")?.hidden');
  await check('document.querySelector("#atom-sample-display strong").textContent==="64" && document.querySelector("#note").value==="Product review retained note"',`${width}: reload resets sample and preserves scratchpad`);
  await evaluate('document.querySelector("#reset").click()');await delay(350);
  await evaluate('document.querySelector("#about-base").scrollIntoView({block:"center"})');await capture(`base-product-overview-${width}.png`);
  for(const theme of ['light','midnight','graphite']){await evaluate(`document.querySelector('#theme').value=${JSON.stringify(theme)};document.querySelector('#theme').dispatchEvent(new Event('change',{bubbles:true}))`);await check(`document.documentElement.dataset.theme===${JSON.stringify(theme)}`,`${width}: ${theme} theme`);}
  await evaluate('document.querySelector("#about-base a").click()');
  await waitFor('document.documentElement.dataset.libraryReady==="true"');
  await check('document.querySelector("#coverage").textContent.includes("194 examples mounted")',`${width}: full atom library navigation and mounting`);
  await capture(`base-product-library-${width}.png`);
  for(const path of ['layers.html','forms.html','system.html','notes.html']){const response=await fetch(`${origin}/${path}`);if(response.status!==200)throw Error(`Broken example link: ${path}`);}
 }
 if(errors.length)throw Error(errors.join('\n'));
 console.log('Product composition review passed at desktop and phone sizes; no runtime exceptions.');
}finally{socket?.close();chrome.kill('SIGTERM');await new Promise(resolve=>{if(chrome.exitCode!==null)resolve();else chrome.once('exit',resolve);});await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200});}
