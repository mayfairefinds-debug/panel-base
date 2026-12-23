import {exerciseAssetStorage,exerciseArtwork,exerciseArtworkImport,exerciseAssetOpenIsolation} from './asset-scenarios.mjs';
import {exerciseResearchTools,exerciseGameResearchPersistence,exerciseCrowdedTabs,exerciseCalculationAuthoring} from './research-scenarios.mjs';
import {exerciseGameDesigner,exerciseScopedGameIntegration,exerciseRecoveredCapabilities} from './game-scenarios.mjs';
import { exerciseMonetizationPreview } from './monetization-scenarios.mjs';
import { spawn } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { CHECKLIST } from '../dist/checklist.js';
import { EXTENSIONS } from '../dist/extensions.js';
import { exerciseNotes } from './notes-scenarios.mjs';
import { exerciseInformationInput } from './input-scenarios.mjs';
import { exercisePersonalPanels } from './personal-scenarios.mjs';
import { exerciseStartupRecovery, measureStartup, exerciseStartupDemand, exerciseStartupDemandMixed, exerciseStartupDemandFailure, exerciseStartupDemandDemo } from './startup-scenarios.mjs';
import { exercisePanelBars } from './bar-scenarios.mjs';
import { exerciseInventory } from './inventory-scenarios.mjs';
const modulePath = process.env.BASE_PLAYWRIGHT_MODULE;
let chromium;
try { ({ chromium } = await import(modulePath ? pathToFileURL(resolve(modulePath)).href : 'playwright')); } catch { throw new Error('Browser checks require a development Playwright installation. Set BASE_PLAYWRIGHT_MODULE to its index.mjs; runtime code has no dependency.'); }
const baseURL = process.env.BASE_URL || 'http://127.0.0.1:4174'; let server;
if (!process.env.BASE_URL) { server = spawn(process.execPath, ['serve.mjs'], { cwd: new URL('../', import.meta.url), env: { ...process.env, BASE_PORT: '4174' }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }); await new Promise((resolve, reject) => { server.stdout.once('data', resolve); server.once('error', reject); server.once('exit', code => reject(new Error(`Preview server exited ${code}`))); }); }
let browser;
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const artifact = name => fileURLToPath(new URL(`../.local/browser/${name}`, import.meta.url));
try {
  browser = await chromium.launch({ headless: true, executablePath: process.env.BASE_BROWSER_EXECUTABLE || undefined, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  await mkdir(new URL('../.local/browser/', import.meta.url), { recursive: true });
  if (process.argv.includes('--startup-performance')) {
    await measureStartup(browser,baseURL,report=>writeFile(artifact('startup-performance.json'),JSON.stringify(report,null,2)+'\n'));
  } else {
  const failures=[],results=[];
  async function scenario(name,run,{mobile=false}={}){
    let context,page;const errors=[];
    try{
      context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},permissions:['clipboard-read','clipboard-write'],reducedMotion:'reduce'});
      page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
      await run(page,errors);
      assert(!errors.length,errors.join('\n'));
      results.push({name,status:'PASS'});console.log('PASS scenario: '+name);
    }catch(error){
      results.push({name,status:'FAIL'});failures.push({name,error:String(error.stack||error),pageErrors:errors});
      console.error('FAIL scenario: '+name+'\n'+String(error.stack||error));
      if(page)try{await page.screenshot({path:artifact('failure-'+name+'.png'),timeout:5000});}catch{}
    }finally{await context?.close();}
  }
  await scenario('startup-demand',page=>exerciseStartupDemand(page,baseURL));
  await scenario('startup-demand-mixed',page=>exerciseStartupDemandMixed(page,baseURL));
  await scenario('startup-demand-failure',page=>exerciseStartupDemandFailure(page,baseURL));
  await scenario('startup-demand-demo',page=>exerciseStartupDemandDemo(page,baseURL));
  if (!process.argv.includes('--startup-demand')) {
  await scenario('contract-pages',async(page,errors)=>{
  for (const path of ['library-checks.html', 'atom-checks.html', 'verify.html', 'notes-checks.html', 'input-checks.html']) {
    await page.goto(`${baseURL}/${path}`); await page.waitForFunction(() => document.title.startsWith('PASS') || document.title.startsWith('FAIL') || document.title.includes(' passed, ') && document.title.includes(' failed'), {}, { timeout: 60000 });
    const failures = (await page.locator('li').allTextContents()).filter(text => text.startsWith('FAIL'));
    console.log(await page.title()); assert(!failures.length, failures.join('\n')); assert(!errors.length, errors.join('\n'));
  }

  });
  await scenario('library-workspace-exports-presets',async(page)=>{
  await page.goto(`${baseURL}/library.html`); await page.waitForFunction(() => document.documentElement.dataset.libraryReady === 'true');
  assert(await page.locator('.atom-card').count() === CHECKLIST.length + EXTENSIONS.length, 'Gallery lost checklist/extension entries');
  await page.locator('#search').fill('combobox'); const combo = page.getByRole('combobox', { name: 'Search options' }); await combo.fill('So'); await combo.press('ArrowDown'); await combo.press('Enter'); assert(await combo.inputValue() === 'South', 'Real keyboard combobox selection failed');
  await page.locator('#search').fill('Modal'); await page.locator('.atom-card:visible button').first().click(); await page.getByRole('dialog').waitFor({ state: 'visible' }); await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.locator('#search').fill(''); await page.locator('#theme').selectOption('midnight'); assert(await page.locator('html').getAttribute('data-theme') === 'midnight', 'Runtime theme update failed'); await page.locator('#theme').selectOption('graphite');
  await page.screenshot({ path: artifact('library-desktop.png') });
  await page.locator('#workspace-bench').scrollIntoViewIfNeeded(); const panel = page.locator('#bench-chart'); const size = await panel.boundingBox();
  const handle = panel.locator('.resize-handle[data-edge="e"]'); assert(await panel.locator('.resize-handle').count() === 8, 'Expected eight directional resize handles'); assert(await handle.count() === 1, 'Expected exactly one east resize handle'); await handle.focus(); await handle.press('ArrowRight'); assert((await panel.boundingBox()).width > size.width, 'Keyboard resize failed');
  await page.getByRole('button', { name: 'Minimize overview', exact: true }).click(); assert(await panel.getAttribute('minimized') !== null, 'Minimize failed'); await page.getByRole('button', { name: 'Restore overview', exact: true }).click();
  await page.getByRole('button', { name: 'Dock overview left', exact: true }).click(); assert(await panel.getAttribute('edge') === 'left', 'Dock failed'); await page.getByRole('button', { name: 'Float overview', exact: true }).click();
  for (const format of ['PNG', 'PDF']) {
    const pending = page.waitForEvent('download'); await panel.getByRole('button', { name: format, exact: true }).click(); const file = await pending, bytes = await readFile(await file.path());
    if (format === 'PNG') assert(bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), 'PNG download signature invalid');
    else { const text = bytes.toString('latin1'), xref = Number(text.match(/startxref\s+(\d+)/)?.[1]); assert(text.startsWith('%PDF-1.4') && text.slice(xref, xref + 4) === 'xref', 'PDF cross-reference invalid'); const offsets = [...text.slice(xref).matchAll(/^(\d{10}) 00000 n /gm)].map(match => Number(match[1])); assert(offsets.length === 5 && offsets.every((offset, i) => text.slice(offset).startsWith(`${i + 1} 0 obj`)), 'PDF object offsets invalid'); }
  }
  await panel.getByRole('button', { name: 'Copy link', exact: true }).click(); const sharedURL = await page.evaluate(() => navigator.clipboard.readText()); assert(sharedURL.includes('/layers.html#view='), 'Share URL did not target its reader');
  await page.locator('#bench-note textarea').fill('Same node, same thought'); await page.getByRole('textbox', { name: 'Layout name', exact: true }).fill('Browser check'); await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.getByRole('button', { name: 'Load', exact: true }).click(); assert(await page.locator('#bench-note textarea').inputValue() === 'Same node, same thought', 'Layout load replaced note');
  const world = page.locator('[data-ui=canvas] > div').first(), beforeMap = await world.getAttribute('style');
  await page.locator('[data-ui=canvas] > svg').first().click({ position: { x: 80, y: 50 } }); assert(await world.getAttribute('style') !== beforeMap, 'Minimap navigation did not pan');
  await page.locator('#workspace-host').getByRole('button', { name: 'Undo', exact: true }).click(); assert(await world.getAttribute('style') === beforeMap, 'Undo did not restore the view transform');
  await page.getByRole('button', { name: 'Zoom out', exact: true }).click(); const titleHandle = panel.locator('.handle'), titleBox = await titleHandle.boundingBox(), beforeDrag = await panel.boundingBox();
  await page.mouse.move(titleBox.x + 12, titleBox.y + 8); await page.mouse.down(); await page.mouse.move(titleBox.x + 60, titleBox.y + 24, { steps: 5 }); await page.mouse.up(); assert((await panel.boundingBox()).x > beforeDrag.x + 10, 'Scaled pointer drag failed');
  await page.screenshot({ path: artifact('workspace-desktop.png') });
  await page.goto(sharedURL); await page.waitForFunction(() => document.documentElement.dataset.assemblyReady === 'true'); assert(await page.locator('#assembly-content svg').count() > 0, 'Shared descriptor did not restore a graph');
  for (const option of await page.locator('#assembly-preset option').evaluateAll(nodes => nodes.map(node => node.value))) { await page.locator('#assembly-preset').selectOption(option); assert(await page.locator('#assembly-content').textContent() !== null, `Preset ${option} failed`); }
  await page.locator('#assembly-preset').selectOption('revenue'); await page.locator('#assembly-step').click(); assert((await page.locator('#assembly-revision').textContent()).includes('1'), 'Source did not step'); assert((await page.locator('#assembly-chart').textContent()).includes('28,595'), 'Panel did not consume the same source revision');
  await page.screenshot({ path: artifact('layers-desktop.png'), fullPage: true });

  });
  await scenario('notes',page=>exerciseNotes(page,baseURL,artifact));
  await scenario('information-input',page=>exerciseInformationInput(page,baseURL,artifact));
  await scenario('inventory',page=>exerciseInventory(page,baseURL));
  await scenario('mobile-library',async(page)=>{
  await page.setViewportSize({ width: 390, height: 844 }); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto(`${baseURL}/library.html`); await page.waitForFunction(() => document.documentElement.dataset.libraryReady === 'true'); const mobileWidth = await page.evaluate(() => ({viewport:innerWidth,document:document.documentElement.scrollWidth}));
  if (mobileWidth.document > mobileWidth.viewport + 1) {
    const diagnostic = await page.evaluate(() => {
      const root = document.documentElement, baseline = root.scrollWidth, results = [];
      // Isolate sections, then individual examples. Wide descendants inside scroll areas are not themselves page overflow.
      function measure(nodes, label) {
        const saved = nodes.map(node => node.style.display);
        nodes.forEach(node => { node.style.display = 'none'; });
        const hidden = root.scrollWidth;
        nodes.forEach((node, i) => { node.style.display = saved[i]; });
        if (hidden < baseline) results.push({section:label, widthWithout:hidden});
      }
      const sections = [...document.querySelectorAll('#catalog > .layer-section')];
      for (const section of sections) measure([section], section.id);
      for (const card of document.querySelectorAll('#catalog .atom-card')) measure([card], card.id);
      const cards = [...document.querySelectorAll('#catalog .atom-card')];
      const saved = cards.map(card => card.style.display);
      cards.forEach(card => { card.style.display = 'none'; });
      const emptyWidth = root.scrollWidth, individual = [];
      for (let i=0; i<cards.length; i++) {
        cards[i].style.display = saved[i];
        const width = root.scrollWidth;
        if(width > emptyWidth) individual.push({card:cards[i].id,width});
        cards[i].style.display = 'none';
      }
      cards.forEach((card,i) => {card.style.display=saved[i];});
      return {baseline,emptyWidth,results,individual};
    });
    console.error('Mobile overflow diagnostic:', JSON.stringify({ ...mobileWidth, ...diagnostic }));
  }
  assert(mobileWidth.document <= mobileWidth.viewport + 1, 'Mobile page overflows horizontally');
  await page.screenshot({ path: artifact('library-mobile.png') });

  },{mobile:true});
  await scenario('startup-recovery',page=>exerciseStartupRecovery(page,baseURL));
  await scenario('recovered-capabilities',page=>exerciseRecoveredCapabilities(page,baseURL,assert));
  await scenario('recovered-capabilities-phone',page=>exerciseRecoveredCapabilities(page,baseURL,assert),{mobile:true});
  await scenario('asset-open-isolation',page=>exerciseAssetOpenIsolation(page,baseURL,assert));
  await scenario('calculation-authoring',page=>exerciseCalculationAuthoring(page,baseURL,assert));
  await scenario('calculation-authoring-phone',page=>exerciseCalculationAuthoring(page,baseURL,assert),{mobile:true});
  await scenario('asset-storage-compatibility',page=>exerciseAssetStorage(page,baseURL,assert));
  let artworkTransfer;
  await scenario('artwork-desktop',async page=>{artworkTransfer=await exerciseArtwork(page,baseURL,assert);});
  await scenario('artwork-fresh-import',async page=>{assert(artworkTransfer,'Artwork export scenario did not complete');await exerciseArtworkImport(page,baseURL,assert,artworkTransfer.backup,artworkTransfer.project);});
  await scenario('artwork-phone',async page=>{await exerciseArtwork(page,baseURL,assert,{mobile:true});},{mobile:true});
  await scenario('game-assets-combined',async page=>{
    await exerciseGameDesigner(page,baseURL,assert);
    const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('panelbase-game-project-v2')).projects);
    const transfer=await exerciseArtwork(page,baseURL,assert);
    const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('panelbase-game-project-v2')).projects);
    for(const project of before)assert(JSON.stringify(after.find(p=>p.id===project.id))===JSON.stringify(project),'Artwork workflow changed an existing Game Developer project');
    const fresh=await browser.newContext({viewport:{width:390,height:844}});
    try{await exerciseArtworkImport(await fresh.newPage(),baseURL,assert,transfer.backup,transfer.project);}finally{await fresh.close();}
  });
  await scenario('game-designer',async(page)=>{await exerciseGameDesigner(page,baseURL,assert);});
  await scenario('game-designer-mobile',async(page)=>{await exerciseGameDesigner(page,baseURL,assert);},{mobile:true});
  await scenario('scoped-context-integration',async(page)=>{await exerciseScopedGameIntegration(page,baseURL,assert);});
  await scenario('research-tools-desktop',page=>exerciseResearchTools(page,baseURL,assert));
  await scenario('research-tools-mobile',page=>exerciseResearchTools(page,baseURL,assert),{mobile:true});
  await scenario('crowded-mobile-tabs',page=>exerciseCrowdedTabs(page,baseURL,assert),{mobile:true});
  await scenario('game-research-persistence',page=>exerciseGameResearchPersistence(page,baseURL,assert));
  await scenario('panel-bars',page=>exercisePanelBars(page,baseURL));
  await scenario('personal-panels',page=>exercisePersonalPanels(page,baseURL,artifact));
  await scenario('monetization-preview',page=>exerciseMonetizationPreview(page,baseURL,artifact));
  }
  console.log('Browser scenario summary: '+JSON.stringify(results));
  if(failures.length){console.error('Browser failures: '+JSON.stringify(failures,null,2));process.exitCode=1;}
  else console.log('PASS complete browser scenarios');
  }
} finally { await browser?.close(); server?.kill(); }
