import {createRequire} from 'node:module';import {mkdir,writeFile} from 'node:fs/promises';import {once} from 'node:events';import assert from 'node:assert/strict';import {fixturePreview} from './shopify/fixture-preview.mjs';import {packagedFixture} from './shopify/package-fixture.mjs';
const require=createRequire(import.meta.url),browserTools=process.env.PANEL_BROWSER_MODULE,axeTools=process.env.PANEL_AXE_MODULE;
if(!browserTools||!axeTools)throw Error('Set PANEL_BROWSER_MODULE and PANEL_AXE_MODULE to external development tools.');
const engines=require(browserTools),AxeBuilder=require(axeTools).default;
const preview=await (process.env.PANEL_PACKAGE_CHECK==='1'?packagedFixture():fixturePreview()),directory=new URL('../.local/browser/'+(process.env.PANEL_CHECK_OUTPUT||'shopify-cross')+'/',import.meta.url);await mkdir(directory,{recursive:true});
const results=[],errors=[],violations=[];let checks=0;
try{
 preview.server.listen(0,'127.0.0.1');await once(preview.server,'listening');const origin='http://127.0.0.1:'+preview.server.address().port;
 for(const name of (process.env.PANEL_CHECK_ENGINES||'chromium,firefox,webkit').split(',')){
  let browser;try{browser=await engines[name].launch({headless:true,...(name==='webkit'&&process.env.PANEL_WEBKIT_EXECUTABLE?{executablePath:process.env.PANEL_WEBKIT_EXECUTABLE}:{})});}catch(error){results.push({engine:name,available:false,error:error.message});continue;}
  const version=browser.version();
  for(const width of [1440,390,320]){
   const context=await browser.newContext({viewport:{width,height:width<800?844:1000},reducedMotion:'reduce'}),page=await context.newPage();let passed=0;
   const check=async(fn,label)=>{assert(await fn(),name+' '+width+': '+label);checks++;passed++;};
   try{
    await fetch(origin+'/__fixture/reset');await page.goto(origin+'/');
    await page.waitForSelector('storefront-hero[data-enhanced]');await check(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'home fits');
    await page.locator('[data-step="1"]').click();await check(()=>page.locator('storefront-hero').getAttribute('data-current').then(x=>x==='1'),'manual next slide');
    await page.locator('[data-hero-track]').focus();await page.keyboard.press('Home');await check(()=>page.locator('storefront-hero').getAttribute('data-current').then(x=>x==='0'),'keyboard first slide');
    await page.keyboard.press('End');await check(()=>page.locator('[data-hero-slide][hidden]').evaluateAll(elements=>elements.length>0&&elements.every(e=>e.inert)),'inactive slide inert');
    if(width<800){await page.locator('header .mobile-nav summary').click();await check(()=>page.locator('header .mobile-nav').evaluate(e=>e.open),'native hamburger');}
    await page.goto(origin+'/products/piece-0?gift=1');await page.locator('[data-recipient-toggle]').check();await page.locator('.add-button').click();
    await check(()=>page.locator('[data-recipient-email]').evaluate(e=>e.validity.valueMissing),'recipient email required');
    await page.locator('[data-recipient-email]').fill('recipient@example.com');await page.locator('[data-recipient-toggle]').uncheck();
    await check(()=>page.locator('[data-recipient-email]').isDisabled(),'recipient excluded without opt-in');
    await page.locator('.pickup-availability summary').click();await check(()=>page.locator('.pickup-availability details').evaluate(e=>e.open),'pickup disclosure');
    await page.locator('.add-button').click();await page.waitForURL('**/cart');await check(()=>page.locator('.cart-item').count().then(n=>n===1),'native add to cart');
    await page.locator('input[name="updates[]"]').fill('2');await page.locator('button[name=update]').click();await check(()=>page.locator('.total').textContent().then(t=>t.includes('38.00')),'native quantity and total');
    await page.locator('button[name=checkout]').click();await page.waitForURL('**/checkout-fixture');await check(()=>page.locator('h1').textContent().then(t=>t==='Fixture checkout entry'),'native checkout intent');
    await page.goto(origin+'/search');await page.locator('input[type=search]').fill('stone');await page.getByText('stone pendant',{exact:false}).waitFor();
    await page.keyboard.press('ArrowDown');await check(()=>page.evaluate(()=>document.querySelector('[data-suggestions]').contains(document.activeElement)),'suggestion keyboard');
    await page.keyboard.press('Escape');await check(()=>page.locator('[data-suggestions]').isHidden(),'suggestions Escape');
    await page.locator('input[type=search]').fill('failed');await page.locator('[data-search-status]').filter({hasText:'unavailable'}).waitFor({state:'attached'});await page.locator('.search-form button').click();
    await check(()=>page.url().includes('q=failed'),'search fallback submits');
    for(const path of ['/?chapters=1&newsletter=1','/products/piece-0?gift=1','/search','/pages/contact','/blogs/stories/article']){
     await page.goto(origin+path);await page.evaluate(()=>document.activeElement.blur());
     const report=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
     for(const v of report.violations)violations.push({engine:name,width,path,id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary,html:n.html}))});
     await check(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page fits '+path);
    }
    await page.goto(origin+'/?chapters=1');await page.locator('.story-chapter summary').first().click();await check(()=>page.locator('.story-chapter').first().evaluate(e=>e.open),'story disclosure');
    await page.locator('body').click({position:{x:1,y:1}});await page.screenshot({path:new URL(name+'-'+width+'.png',directory).pathname,fullPage:true});
    results.push({engine:name,version,width,javaScript:true,passed});
   }catch(error){errors.push({engine:name,version,width,error:error.stack});}finally{await context.close();}
   const native=await browser.newContext({javaScriptEnabled:false,viewport:{width,height:844}}),nativePage=await native.newPage();
   try{
    await fetch(origin+'/__fixture/reset');await nativePage.goto(origin+'/');await nativePage.locator('[data-to="1"]').click();assert(nativePage.url().includes('#HeroSlide-'));checks++;
    await nativePage.goto(origin+'/products/piece-0');await nativePage.locator('.option-value').nth(1).click();assert(await nativePage.locator('.add-button').isDisabled());checks++;
    await nativePage.locator('.option-value').first().click();await nativePage.locator('.add-button').click();await nativePage.waitForURL('**/cart');assert.equal(await nativePage.locator('.cart-item').count(),1);checks++;
    results.push({engine:name,version,width,javaScript:false,passed:3});
   }catch(error){errors.push({engine:name,version,width,javaScript:false,error:error.stack});}finally{await native.close();}
   await writeFile(new URL('result.json',directory),JSON.stringify({checks,results,errors,violations,provider:'explicit Shopify fixtures',packagedRelease:preview.receipt?.id||null,realPayments:false},null,2));
  }
  await browser.close();
 }
 console.log(JSON.stringify({checks,engines:results.filter(x=>x.available!==false).map(x=>x.engine).filter((x,i,a)=>a.indexOf(x)===i),unavailable:results.filter(x=>x.available===false).map(x=>x.engine),errors:errors.length,accessibilityViolations:violations.length}));
 if(errors.length||violations.length)process.exitCode=1;
}finally{await preview.dispose();}
