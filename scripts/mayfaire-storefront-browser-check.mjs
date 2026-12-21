// Real shop plus explicit in-browser provider fixtures; never creates a live cart.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const origin=process.env.MAYFAIRE_URL||'http://127.0.0.1:4176',profile=await mkdtemp(join(tmpdir(),'mayfaire-shop-'));
const chrome=spawn('google-chrome',['--headless','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:['ignore','ignore','pipe']});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms)),pending=new Map(),errors=[];let socket,sequence=0,startError;
chrome.on('error',error=>startError=error);
function command(method,params={}){return new Promise((resolve,reject)=>{const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error(`Timed out ${method}`));},20000);pending.set(id,{resolve:value=>{clearTimeout(timer);resolve(value);},reject:error=>{clearTimeout(timer);reject(error);}});socket.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const r=await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
async function wait(expression){for(let i=0;i<180;i++){if(await evaluate(expression))return;await delay(100);}throw Error(`Not ready ${expression}; ${errors.join('; ')}`);}
let checks=0;
async function check(expression,label){if(!await evaluate(expression))throw Error(label);checks++;console.log(`PASS ${label}`);}
async function capture(name){const folder=new URL('../.local/browser/',import.meta.url);await mkdir(folder,{recursive:true});const r=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(new URL(name,folder),Buffer.from(r.data,'base64'));}
const fixture=`(()=>{
 const real=window.fetch.bind(window);
 window.shopFixture={calls:[],sold:false,slow:null,fail:false};
 const node=id=>({id:'gid://shopify/Product/'+id,onlineStoreUrl:id==='1001'?'https://public-fixture.example/products/necklace':null,title:id==='1001'?'Fixture gemstone necklace':'Fixture copper bracelet',description:'Explicit test piece for browser verification, not a live listing.',availableForSale:true,featuredImage:null,priceRange:{minVariantPrice:{amount:'24.00',currencyCode:'USD'}}});
 window.fetch=async(url,options)=>{
  if(!String(url).startsWith('https://0jtvzy-41.myshopify.com/api/'))return real(url,options);
  const {query,variables}=JSON.parse(options.body);shopFixture.calls.push({query,variables});
  if(query.includes('MayfaireCollection'))return new Response(JSON.stringify({data:{collection:{products:{nodes:[node('1001'),node('1002')],pageInfo:{hasNextPage:false,endCursor:null}}}}}));
  if(query.includes('PanelBaseProduct')){
   const id=variables.id.split('/').at(-1);if(shopFixture.slow===id)await new Promise(r=>setTimeout(r,180));
   const p=node(id);p.images={nodes:[{url:'https://mayfaire-fixture.invalid/one.svg',altText:'Fixture photograph one'},{url:'https://mayfaire-fixture.invalid/two.svg',altText:'Fixture photograph two'}]};p.variants={nodes:[{id:'gid://shopify/ProductVariant/'+id,title:'Default Title',availableForSale:!(shopFixture.sold&&id==='1001'),requiresShipping:true,price:{amount:'24.00',currencyCode:'USD'}}],pageInfo:{hasNextPage:false}};
   return new Response(JSON.stringify({data:{product:p}}));
  }
  if(shopFixture.fail)return new Response('Fixture provider failure',{status:503});
  const lines=variables.input.lines.map(line=>({quantity:line.quantity,merchandise:{id:line.merchandiseId}}));
  return new Response(JSON.stringify({data:{cartCreate:{cart:{checkoutUrl:'https://0jtvzy-41.myshopify.com/checkouts/fixture',totalQuantity:lines.length,lines:{nodes:lines}},userErrors:[],warnings:[]}}}));
 };
})();`;
try{
 let port;for(let i=0;i<100;i++){if(startError)throw startError;try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break;}catch{await delay(100);}}
 if(!port)throw Error('Chrome unavailable');
 const target=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();socket=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
  socket.addEventListener('message',event=>{const m=JSON.parse(event.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);if(m.method==='Fetch.requestPaused')command('Fetch.fulfillRequest',{requestId:m.params.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'image/svg+xml'}],body:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#ead6b9"/><circle cx="200" cy="150" r="65" fill="#436657"/></svg>').toString('base64')}).catch(error=>errors.push(error.message));});
 await command('Page.enable');await command('Runtime.enable');
  await command('Fetch.enable',{patterns:[{urlPattern:'https://mayfaire-fixture.invalid/*',requestStage:'Request'}]});
 for(const [width,height]of [[1440,1000],[390,844]]){
  await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false}).catch(()=>command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false}));
  await command('Page.navigate',{url:origin+'/'});await wait('document.querySelector(".brand-hero h1")');
  await wait('document.querySelector("[data-catalog-status]").textContent!=="Opening the collection…"');
  await check('document.title.startsWith("MayFaire Fire")&&document.querySelector(".brand-hero h1").textContent.includes("Through My Hands")',`${width}: real brand homepage and owner headline`);
  await check('document.querySelectorAll(".story-section").length===7&&document.querySelector(".brand-story").textContent.includes("three days or longer")&&document.querySelector(".brand-story").textContent.includes("beeswax, lanolin, jojoba oil")',`${width}: all seven source story sections retained`);
  await check('document.documentElement.scrollWidth<=innerWidth',`${width}: real homepage has no horizontal overflow`);
  await check(width<760?'document.querySelector("#fire-inventory").getAttribute("edge")==="left"&&!document.querySelector("#fire-inventory").hasAttribute("open")':'(()=>{const w=document.querySelector("#fire-workspace").clientWidth,l=document.querySelector("#fire-inventory").getBoundingClientRect().width,v=document.querySelector("#fire-viewer").getBoundingClientRect().width;return l/w>=.23&&l/w<=.28&&v/w>.65;})()',`${width}: desktop quarter-width inventory or mobile inventory flyout`);
  await capture(`mayfaire-fire-home-${width}.png`);
  await evaluate('document.querySelector("[data-open-cart]").click()');
  await check('document.querySelector("#fire-cart").hasAttribute("open")&&document.querySelector("[data-checkout]").disabled',`${width}: real empty bag opens and checkout stays disabled`);
  await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape'});
  await check('!document.querySelector("#fire-cart").hasAttribute("open")&&document.activeElement===document.querySelector("[data-open-cart]")',`${width}: Escape closes the real bag flyout and returns focus`);
 }
 await command('Page.addScriptToEvaluateOnNewDocument',{source:fixture});
 for(const [width,height]of [[1440,1000],[390,844]]){
  await command('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await command('Page.navigate',{url:origin+'/'});
  await wait('document.querySelectorAll("[data-product-id]").length===2');
  await evaluate('document.querySelector("[data-browse]").click()');
  await check('shopFixture.calls[0].variables.handle==="mayfaire-fire"',`${width}: fixture queries only the handmade collection`);
  await evaluate('document.querySelector("[data-search]").value="copper";document.querySelector("[data-search]").dispatchEvent(new Event("input",{bubbles:true}))');
  await check('document.querySelectorAll("[data-product-id]").length===1&&document.querySelector("[data-product-id]").textContent.includes("copper")',`${width}: list search filters loaded pieces`);
  await evaluate('document.querySelector("[data-search]").value="";document.querySelector("[data-search]").dispatchEvent(new Event("input",{bubbles:true}));document.querySelectorAll("[data-product-id]")[0].click()');await wait('document.querySelector("[data-add-piece]")');
  await evaluate('document.querySelectorAll(".piece-thumbnails button")[1].click()');
  await check('document.querySelector("[data-public-share]").snapshot().url==="https://public-fixture.example/products/necklace"&&document.querySelector("[data-public-share] [data-share-url]").readOnly',`${width}: explicit provider public URL enables sharing without guessed product paths`);
  await evaluate('window.keptPublicSharing=document.querySelector("[data-public-share]");keptPublicSharing.open=true');
  await check('document.querySelector(".piece-gallery").getAttribute("aria-label")==="Photograph 2 of 2"&&document.querySelectorAll(".piece-thumbnails button")[1].getAttribute("aria-pressed")==="true"',`${width}: native gallery buttons select the explicit photograph`);
  await evaluate('document.querySelector("[data-add-piece]").click();document.querySelector("[data-add-piece]").click()');
  await check('document.querySelector("[data-cart-count]").textContent==="1"&&document.querySelector("[data-add-piece]").disabled',`${width}: unique piece enters bag only once`);
  await evaluate('document.querySelector("[data-close-cart]").click();document.querySelector("[data-browse]").click();document.querySelectorAll("[data-product-id]")[1].click()');await wait('document.querySelector(".piece-page h1")?.textContent.includes("copper")');
  await evaluate('document.querySelector("[data-add-piece]").click()');
  await check('document.querySelectorAll("[data-cart-product]").length===2&&document.querySelector("[data-subtotal]").textContent.includes("48.00")',`${width}: two distinct pieces share the bag with a subtotal`);
  await check('!document.querySelector("[data-public-share]")&&!keptPublicSharing.childNodes.length',`${width}: changing to a piece without a public URL disposes sharing and never fabricates a link`);
  await evaluate('document.querySelector("[data-checkout]").click();document.querySelector("[data-checkout]").click()');await wait('!document.querySelector("[data-checkout-link]").hidden');
  await check('shopFixture.calls.filter(c=>c.query.includes("mutation")).length===1&&shopFixture.calls.find(c=>c.query.includes("mutation")).variables.input.lines.every(l=>l.quantity===1)&&document.querySelector("[data-checkout-link]").target==="_blank"',`${width}: exact multi-piece fixture cart and explicit Shopify handoff`);
  await delay(350);await check('(()=>{const r=document.querySelector("#fire-cart").getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1;})()',`${width}: settled checkout flyout stays in the viewport`);await capture(`mayfaire-fire-cart-${width}.png`);
  await evaluate('document.querySelector("[data-cart-product] button").click()');
  await check('document.querySelectorAll("[data-cart-product]").length===1&&document.querySelector("[data-checkout-link]").hidden&&!document.querySelector("[data-checkout-link]").hasAttribute("href")',`${width}: removal immediately invalidates prepared checkout`);
  await evaluate('document.querySelector("[data-close-cart]").click();document.querySelector("[data-browse]").click();document.querySelectorAll("[data-product-id]")[0].click()');await wait('document.querySelector(".piece-page h1")?.textContent.includes("necklace")');
  await evaluate('document.querySelector("[data-add-piece]").click();shopFixture.sold=true;document.querySelector("[data-checkout]").click()');await wait('document.querySelector("[data-cart-status]").textContent.includes("no longer available")');
  await check('document.querySelector("[data-checkout-link]").hidden&&document.querySelectorAll("[data-cart-product]").length===2&&shopFixture.calls.filter(c=>c.query.includes("mutation")).length===1',`${width}: newly unavailable piece blocks checkout without silently dropping it`);
  await evaluate('document.querySelector("[data-close-cart]").click();shopFixture.sold=false;shopFixture.slow="1001";document.querySelector("[data-browse]").click();document.querySelectorAll("[data-product-id]")[0].click();document.querySelectorAll("[data-product-id]")[1].click()');await delay(250);
  await check('document.querySelector(".piece-page h1").textContent.includes("copper")',`${width}: slow earlier product cannot replace a later selection`);
  await capture(`mayfaire-fire-piece-${width}.png`);
  await command('Page.reload');await wait('document.querySelectorAll("[data-product-id]").length===2');
  await check('document.querySelector("[data-cart-count]").textContent==="0"&&!localStorage.length&&!sessionStorage.length',`${width}: reload starts a fresh anonymous bag without saved buyer state`);
  await check('document.documentElement.scrollWidth<=innerWidth',`${width}: fixture interaction layout has no horizontal overflow`);
 }
 if(errors.length)throw Error(errors.join('\n'));console.log(`Mayfaire storefront: ${checks} browser assertions passed; no live carts or payments.`);
}finally{socket?.close();chrome.kill('SIGTERM');await new Promise(resolve=>{if(chrome.exitCode!==null)resolve();else chrome.once('exit',resolve);});await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200});}
