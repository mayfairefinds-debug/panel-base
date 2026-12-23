/** An outdated module must show recovery instructions without clearing user data. */
export async function exerciseStartupRecovery(page, baseURL) {
  const assert = (value, message) => { if (!value) throw new Error(message); };
 const response = await page.goto(`${baseURL}/`);
 assert(response.headers()['cache-control'] === 'no-store', 'HTML caching still enabled');
 await page.waitForFunction(() => document.querySelector('#startup-status').hidden);
 const panelIds = () => page.locator('base-panel').evaluateAll(nodes => nodes.map(node => node.id).sort());
 const required = ["about-base","account-panel","activity","atom-showcase","bar-brand","bar-clock","bar-controls","bar-live","bar-navigation","bar-personal","communications-panel","feature-capabilities","feature-host","feature-library","help","inspector","library","mount","notes","purchase-panel","signal","tray","user-functions","welcome"];
 const initial = await panelIds();
 assert(required.every(id => initial.includes(id)) && new Set(initial).size === initial.length, 'Cold startup missing required panels or duplicate IDs: '+JSON.stringify(initial));
 await page.locator('#note').fill('Retain startup recovery draft');
 await page.route('**/core/layout.js', route => route.fulfill({ contentType: 'text/javascript', body: 'export const PANEL_EDGES = []; export const clampPosition = () => ({x:0,y:0}); export const normalizePanel = () => null;' }));
 await page.reload();
 await page.waitForFunction(() => document.querySelector('#startup-status').textContent.includes('could not start'));
 assert(await page.locator('#startup-status').isVisible(), 'Module linking failure left a blank page');
 assert(await page.evaluate(() => JSON.parse(localStorage.getItem('base-workspace-v1')).note) === 'Retain startup recovery draft', 'Failure changed saved draft');
 await page.unroute('**/core/layout.js'); await page.reload();
 await page.waitForFunction(() => document.querySelector('#startup-status').hidden);
 assert(await page.locator('#note').inputValue() === 'Retain startup recovery draft', 'Recovery lost draft');
 await page.reload(); await page.waitForFunction(() => document.querySelector('#startup-status').hidden);
 const warm = await panelIds();
 assert(JSON.stringify(warm) === JSON.stringify(initial), 'Warm reload changed panel identities: '+JSON.stringify({initial,warm}));
 assert(await page.locator('#note').inputValue() === 'Retain startup recovery draft', 'Warm reload lost draft');
 console.log('PASS startup recovery: stale module failure preserves draft, recovery and warm reload preserve panel identities.');
}

/** PERF measurement only: an isolated, repeatable real browser waterfall, not a size estimate. */
export async function measureStartup(browser, baseURL, saveReport) {
  const viewport = {width:1440,height:1000};
  const profile = {latency:150, downloadThroughput:200000, uploadThroughput:93750, cpuRate:4};
  const report = {viewport, profile, browser:browser.version(), runs:[]};
  const assert = (value, message) => { if (!value) throw new Error(message); };
  const fresh = () => browser.newContext({viewport,reducedMotion:'reduce'});
  async function instrument(context) {
    await context.addInitScript(() => {
      performance.setResourceTimingBufferSize(4096);
      window.perfStartup = {initialStorageKeys:localStorage.length,longTasks:[]};
      new PerformanceObserver(list => {
        window.perfStartup.longTasks.push(...list.getEntries().map(({startTime,duration})=>({startTime,duration})));
      }).observe({type:'longtask',buffered:true});
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
    await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:profile.latency,downloadThroughput:profile.downloadThroughput,uploadThroughput:profile.uploadThroughput});
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:profile.cpuRate});
    let requests = [], active = new Map(), errors = [];
    cdp.on('Network.requestWillBeSent',e=>{
      const row = {url:e.request.url,type:e.type,start:e.timestamp};
      requests.push(row);active.set(e.requestId,row);
    });
    cdp.on('Network.loadingFinished',e=>{
      const row=active.get(e.requestId);
      if(row){row.end=e.timestamp;row.wireBytes=e.encodedDataLength;active.delete(e.requestId);}
    });
    cdp.on('Network.loadingFailed',e=>{
      const row=active.get(e.requestId);
      if(row){row.end=e.timestamp;row.failure=e.errorText;active.delete(e.requestId);}
    });
    page.on('pageerror',e=>errors.push(e.message));
    async function sample(label,{reload=false,heavy=false}={}) {
      requests=[];active=new Map();errors=[];
      if(reload) await page.reload({waitUntil:'commit'});
      else await page.goto(baseURL+'/',{waitUntil:'commit'});
      await page.waitForFunction(()=>document.querySelector('#startup-status')?.hidden && document.querySelector('#add') && document.querySelector('#panel-list')?.children.length,{}, {timeout:120000});
      const shellReady = await page.evaluate(()=>performance.now());
      let selectedReady = shellReady;
      if(heavy) {
        await page.waitForFunction(()=>document.querySelector('#workspace-configuration').value==='music' && document.querySelector('#music-transport-panel')?.dataset.compositionState==='ready',{}, {timeout:120000});
        selectedReady=await page.evaluate(()=>performance.now());
      }
      // No user action or prefetch trigger during the idle observation.
      await page.waitForTimeout(10000);
      await page.waitForLoadState('networkidle',{timeout:120000});
      const pageData=await page.evaluate(()=>{
        const entries=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')];
        return {idleAt:performance.now(),initialStorageKeys:window.perfStartup.initialStorageKeys,longTasks:window.perfStartup.longTasks,
          resources:entries.map(({name,initiatorType,startTime,responseEnd,decodedBodySize,encodedBodySize,transferSize})=>({name,initiatorType,startTime,responseEnd,decodedBodySize,encodedBodySize,transferSize}))};
      });
      const sum = resources=>({count:resources.length,...Object.fromEntries(['decodedBodySize','encodedBodySize','transferSize'].map(key=>[key,resources.reduce((n,r)=>n+r[key],0)]))});
      const run={label,shellReady,selectedReady,...pageData,requests:[...requests],pendingRequests:[...active.values()],errors:[...errors],
        throughShell:sum(pageData.resources.filter(r=>r.startTime<=shellReady)),throughSelected:sum(pageData.resources.filter(r=>r.startTime<=selectedReady)),throughIdle:sum(pageData.resources)};
      report.runs.push(run);
      await saveReport(report);
      assert(!errors.length,errors.join('\n'));
      assert(!active.size,'Network still pending at measurement boundary');
      assert(!requests.some(row=>row.failure),'A resource request failed during measurement');
      if(label.startsWith('cold')) assert(pageData.initialStorageKeys===0,'Cold context contained storage');
      // Confirm that the measured shell is actually functional, not merely painted.
      const before=await page.locator('base-panel[data-custom]').count();
      await page.locator('#add').click();
      const note=page.locator('base-panel[data-custom]').last();
      assert(await page.locator('base-panel[data-custom]').count()===before+1,'Add did not create a panel');
      await note.locator('textarea').fill('PERF isolated fixture');
      const geometry=()=>note.evaluate(node=>({x:node.style.getPropertyValue('--x'),y:node.style.getPropertyValue('--y'),w:node.style.getPropertyValue('--w'),h:node.style.getPropertyValue('--h')}));
      const handle=note.locator('.handle');
      let old=await geometry();
      await handle.click({trial:true});
      const box=await handle.boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
      await page.mouse.down();
      await page.mouse.move(box.x+box.width/2+45,box.y+box.height/2+35,{steps:6});
      await page.mouse.up();
      let next=await geometry();
      assert(old.x!==next.x||old.y!==next.y,'Pointer drag did not move panel');
      old=next;
      await note.locator('.resize-handle[data-edge=e]').press('ArrowRight');
      next=await geometry();
      assert(old.w!==next.w,'Keyboard resize did not resize panel');
      await note.locator('select.location').selectOption('left');
      assert(await note.getAttribute('edge')==='left','Dock failed');
      assert(await note.locator('textarea').inputValue()==='PERF isolated fixture','Dock replaced content');
      const title=await note.getAttribute('title');
      // Reopen through the original tray control and verify content identity.
      await note.locator('.close').click();
      if(await page.locator('#tray').getAttribute('open')===null) await page.locator('#tray base-tab').click();
      await page.locator('#panel-list').getByRole('button',{name:title,exact:true}).click();
      assert(await note.getAttribute('hidden')===null && await note.locator('textarea').inputValue()==='PERF isolated fixture','Reopen lost note');
      run.shellInteractionVerified=true;
      await saveReport(report);
      console.log(label,JSON.stringify({shellReady,selectedReady,throughShell:run.throughShell,throughIdle:run.throughIdle}));
    }
    return {page,cdp,sample};
  }
  for(let i=1;i<=5;i++){
    const context=await fresh();
    try{
      const {page,cdp,sample}=await instrument(context);
      await sample('cold-'+i);
      if(i===5){
        await cdp.send('Network.setCacheDisabled',{cacheDisabled:false});
        await sample('warm',{reload:true});
        await page.locator('#workspace-configuration').selectOption('music');
        await page.waitForFunction(()=>document.querySelector('#music-transport-panel')?.dataset.compositionState==='ready' && JSON.parse(localStorage.getItem('base-workspace-v1')).configuration==='music',{}, {timeout:120000});
        await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
        await sample('returning-music',{reload:true,heavy:true});
      }
    }finally{await context.close();}
  }
  const cold=report.runs.filter(run=>run.label.startsWith('cold'));
  report.coldSummary=Object.fromEntries([
    ['shellReady',r=>r.shellReady],['decodedThroughShell',r=>r.throughShell.decodedBodySize],['decodedThroughIdle',r=>r.throughIdle.decodedBodySize],
  ].map(([key,select])=>{
    const values=cold.map(select).sort((a,b)=>a-b);
    return [key,{min:values[0],median:values[2],max:values[4]}];
  }));
  await saveReport(report);
}

/** First PERF cut: original housing, on-demand content and retained session identity. */
export async function exerciseStartupDemand(page, baseURL) {
  const assert=(value,message)=>{if(!value)throw new Error(message);};
  const requests=[];
  page.on('request',request=>requests.push(new URL(request.url()).pathname));
  const requested=name=>requests.filter(path=>path.endsWith(name)).length;
  const ready=id=>page.locator('#'+id+'[data-composition-state=ready]').waitFor({state:'attached'});
  const config=page.locator('#workspace-configuration');
  await page.goto(baseURL+'/');
  await page.waitForFunction(()=>document.querySelector('#startup-status').hidden);
  await page.waitForTimeout(10000);
  assert(!requested('/feature-workspace.js')&&!requested('/tools/music/studio.js'),'Cold default requested optional composition');
  assert(await page.locator('#feature-library').count()===1,'Original housing missing');
  await page.locator('[data-open=feature-library]').click();
  await ready('feature-library');
  assert(await config.inputValue()==='default','Direct Library open changed space');
  assert(requested('/feature-workspace.js')===1&&!requested('/tools/music/studio.js'),'Direct Library loaded unrelated Music or duplicated its owner');
  const library=page.locator('#feature-library');
  await library.evaluate(node=>node.raise());
  const search=library.locator('input[type=search]');
  await search.fill('button');
  await search.evaluate(node=>window.perfSearchNode=node);
  await config.selectOption('features');
  await ready('feature-host');
  await config.selectOption('library');
  assert(await search.inputValue()==='button'&&await search.evaluate(node=>node===window.perfSearchNode),'Library draft or identity lost on A→B→A');
  assert(requested('/feature-workspace.js')===1,'Library owner loaded twice');
  await config.selectOption('default');
  if(await page.locator('#tray').getAttribute('open')===null)await page.locator('#tray base-tab').click();
  await page.locator('#panel-list').getByRole('button',{name:'Transport',exact:true}).click();
  await ready('music-transport-panel');
  assert(await config.inputValue()==='default','Independent Music tray request changed space');
  const transport=page.locator('#music-transport-panel');
  await transport.locator(':scope > div').first().evaluate(node=>window.perfMusicNode=node);
  await config.selectOption('music');
  await config.selectOption('default');
  await config.selectOption('music');
  assert(await transport.locator(':scope > div').first().evaluate(node=>node===window.perfMusicNode),'Music content remounted across spaces');
  assert(requested('/tools/music/studio.js')===1,'Music imported twice');
  requests.length=0;
  await page.reload();
  await ready('music-transport-panel');
  assert(await config.inputValue()==='music','Saved selection not restored');
  assert(requested('/tools/music/studio.js')===1&&!requested('/feature-workspace.js'),'Restoring Music loaded the wrong optional owners');
}

export async function exerciseStartupDemandMixed(page,baseURL){
  const assert=(value,message)=>{if(!value)throw new Error(message);};
  const requests=[];
  page.on('request',r=>requests.push(new URL(r.url()).pathname));
  const requested=name=>requests.filter(path=>path.endsWith(name)).length;
  const config=page.locator('#workspace-configuration');
  await page.goto(baseURL+'/');
  await page.waitForFunction(()=>document.querySelector('#startup-status').hidden);
  await page.locator('#inspector base-tab').click();
  await page.locator('#configuration-name').fill('PERF mixed fixture');
  await page.locator('#configuration-create').click();
  const custom=await config.inputValue();
  assert(custom.startsWith('custom-'),'Custom space creation failed');
  const toggle=id=>page.locator('#configuration-tools [data-tool-id="'+id+'"]');
  if(await page.locator('#inspector').getAttribute('open')===null)await page.locator('#inspector base-tab').click();
  await toggle('music-transport-panel').check();
  await page.locator('#music-transport-panel[data-composition-state=ready]').waitFor({state:'attached'});
  assert(requested('/tools/music/studio.js')===1&&!requested('/feature-workspace.js'),'Music membership loaded unrelated feature owner');
  await toggle('feature-capabilities').check();
  await page.locator('#feature-capabilities[data-composition-state=ready]').waitFor({state:'attached'});
  assert(requested('/feature-workspace.js')===1,'Custom mixed membership did not load feature owner');
  await page.reload();
  await page.locator('#feature-capabilities[data-composition-state=ready]').waitFor({state:'attached'});
  await page.locator('#music-transport-panel[data-composition-state=ready]').waitFor({state:'attached'});
  assert(await config.inputValue()===custom,'Mixed configuration selection lost');
  assert(await page.evaluate(()=>{const saved=JSON.parse(localStorage.getItem('base-workspace-v1'));const config=saved.customConfigurations.find(x=>x.id===saved.configuration);return config.tools.includes('music-transport-panel')&&config.tools.includes('feature-capabilities');}),'Mixed configuration membership lost');
}

export async function exerciseStartupDemandFailure(page,baseURL){
  const assert=(value,message)=>{if(!value)throw new Error(message);};
  const config=page.locator('#workspace-configuration');
  await page.route(url=>url.pathname.endsWith('/feature-workspace.js')&&url.searchParams.get('v')==='config-merge-1',route=>route.abort());
  let release;
  const gate=new Promise(resolve=>release=resolve);
  await page.route('**/tools/music/studio.js',async route=>{await gate;await route.continue();});
  try{
    await page.goto(baseURL+'/');
    await page.waitForFunction(()=>document.querySelector('#startup-status').hidden);
    await page.locator('[data-open=feature-library]').click();
    const library=page.locator('#feature-library');
    await library.locator('[role=alert]').waitFor();
    assert(!await library.getAttribute('aria-busy'),'Failed module remained busy');
    await page.locator('#add').click();
    const note=page.locator('base-panel[data-custom]').last();
    await note.locator('textarea').fill('Retain during failure');
    await library.evaluate(node=>node.raise());
    await library.getByRole('button',{name:'Retry loading'}).click();
    await page.locator('#feature-library[data-composition-state=ready]').waitFor({state:'attached'});
    await config.selectOption('music');
    await page.locator('#music-transport-panel[data-composition-state=pending]').waitFor({state:'attached'});
    await config.selectOption('default');
    release();
    await page.locator('#music-transport-panel[data-composition-state=ready]').waitFor({state:'attached'});
    assert(await config.inputValue()==='default'&&await page.locator('#music-transport-panel').getAttribute('hidden')!==null,'Late mount changed the selected space');
    assert(await note.locator('textarea').inputValue()==='Retain during failure','Optional failure or late completion lost note content');
    assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('base-workspace-v1')).configuration)==='default','Late mount overwrote saved selection');
  }finally{release();}
}

/** Catalog metadata can be browsed without requesting the optional Music demo. */
export async function exerciseStartupDemandDemo(page,baseURL){
  const assert=(value,message)=>{if(!value)throw new Error(message);};
  const requests=[];
  page.on('request',r=>requests.push(new URL(r.url()).pathname));
  const musicRequests=()=>requests.filter(path=>path.endsWith('/tools/music/studio.js')).length;
  let release;
  const gate=new Promise(resolve=>release=resolve);
  await page.route('**/tools/music/studio.js',async route=>{await gate;await route.continue();});
  try{
    await page.goto(baseURL+'/');
    await page.waitForFunction(()=>document.querySelector('#startup-status').hidden);
    await page.locator('[data-open=feature-library]').click();
    const library=page.locator('#feature-library');
    await page.locator('#feature-library[data-composition-state=ready]').waitFor({state:'attached'});
    await library.evaluate(node=>node.raise());
    const search=library.locator('input[type=search]');
    const entry=library.locator('#feature-entry-extension-music-studio');
    await search.fill('Music studio');
    await entry.click();
    assert(musicRequests()===0,'Browsing Music metadata requested the studio');
    const preview=library.locator('.feature-workspace-preview');
    const open=preview.getByRole('button',{name:'Open Music studio example'});
    await open.click();
    await page.waitForFunction(()=>document.querySelector('#feature-library .feature-workspace-preview [aria-busy=true]'));
    await search.fill('button');
    release();
    await search.fill('Music studio');
    await entry.click();
    await open.click();
    await preview.getByRole('button',{name:'Connect MIDI'}).waitFor();
    assert(musicRequests()===1,'Music preview duplicated or failed to request the module');
    assert(await page.locator('#music-transport-panel').getAttribute('data-composition-state')===null,'Catalog demo mounted the workspace Music owner');
    await search.fill('button');
    assert(await preview.getByRole('button',{name:'Connect MIDI'}).count()===0,'Leaving the demo retained its controls');
  }finally{release();}
}
