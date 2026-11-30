/** Real pointer, keyboard, identity and persistence checks for panel bar placement. */
export async function exercisePanelBars(page, baseURL) {
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  await page.goto(`${baseURL}/`);
  await page.waitForFunction(() => document.querySelector('#bar-clock')?.shadowRoot && document.querySelector('#panel-list')?.children.length > 0);
  assert(await page.locator('base-panel[placement=bar]').count() === 6, 'First-run bar defaults missing');
  await page.evaluate(() => { window.barClockNode = document.querySelector('#clock'); window.barNoteNode = document.querySelector('#note'); });
  // Closed edge tabs remain reachable with the new bar-reserved canvas.
  for (const id of ['library', 'inspector', 'activity', 'help', 'tray']) {
    const tab = page.locator(`#${id}`).locator('base-tab');
    const bounds = await tab.boundingBox();
    assert(bounds && bounds.x >= -1 && bounds.y >= -1 && bounds.x + bounds.width <= 1441 && bounds.y + bounds.height <= 1001, `Unreachable ${id} flyout tab`);
  }
  await page.locator('#inspector').locator('base-tab').click();
  assert(await page.locator('#inspector').getAttribute('open') !== null, 'Existing flyout failed to open');
  await page.keyboard.press('Escape');
  assert(await page.locator('#inspector').getAttribute('open') === null, 'Scoped Escape failed');
  await page.locator('#bar-controls .handle').focus();
  await page.locator('#bar-controls .close').click();
  assert(await page.locator('#bar-controls').getAttribute('hidden') !== null, 'Bar close failed');
  await page.locator('#tray').locator('base-tab').click();
  await page.locator('#panel-list').getByRole('button', { name: 'Workspace controls', exact: true }).click();
  assert(await page.locator('#bar-controls').getAttribute('hidden') === null, 'Tools failed to reopen bar panel');
  await page.keyboard.press('Escape');
  const clock = page.locator('#bar-clock'), handle = clock.locator('.handle');
  await handle.focus(); await handle.press('ArrowLeft');
  assert(await clock.getAttribute('bar-order') === '1', 'Keyboard bar ordering failed');
  await handle.press('ArrowDown');
  assert(await clock.getAttribute('placement') === null, 'Keyboard detach failed');
  assert(await page.evaluate(() => document.querySelector('#clock') === window.barClockNode), 'Detach replaced clock content');
  await clock.locator('select.location').selectOption('right');
  await clock.locator('select.location').selectOption('bar');
  assert(await page.evaluate(() => document.querySelector('#clock') === window.barClockNode), 'Flyout/bar transition replaced clock');
  const floatingSize = await clock.evaluate(node => [node.style.getPropertyValue('--w'),node.style.getPropertyValue('--h')]);
  const bounds = await handle.boundingBox();
  await page.mouse.move(bounds.x + 4, bounds.y + 15); await page.mouse.down();
  await page.mouse.move(bounds.x + 50, 260, { steps: 8 }); await page.mouse.up();
  assert(await clock.getAttribute('placement') === null, 'Pointer detach failed');
  assert(await clock.evaluate((node,size) => node.style.getPropertyValue('--w')===size[0]&&node.style.getPropertyValue('--h')===size[1],floatingSize), 'Bar detach overwrote floating dimensions');
  await handle.click({trial:true});
  const floating = await handle.boundingBox();
  assert(floating && floating.width>0 && floating.height>0, 'Detached panel has no usable move handle');
  const destination = await page.locator('#workspace').evaluate(node => {
    const rect=node.getBoundingClientRect(), height=parseFloat(node.style.getPropertyValue('--panel-bar-height'));
    return {x:rect.left+60,y:rect.top+Math.min(18,height/2)};
  });
  await page.evaluate(() => {
    window.barDragEvents=[];
    const root=document.querySelector('#workspace');
    for(const type of ['pointerdown','panel-drag','panel-drop','panel-drag-end'])root.addEventListener(type,event=>{
      window.barDragEvents.push({type,id:event.target.id,source:event.composedPath()[0]?.className,x:event.detail?.x??event.clientX,y:event.detail?.y??event.clientY});
    },{once:type==='pointerdown'});
  });
  await page.mouse.move(floating.x + floating.width/2, floating.y + floating.height/2); await page.mouse.down();
  await page.mouse.move(destination.x, destination.y, { steps: 10 }); await page.mouse.up();
  assert(await clock.getAttribute('placement') === 'bar', 'Pointer drop into bar failed: '+JSON.stringify(await page.evaluate(()=>window.barDragEvents)));
  const note = page.locator('#note'); await note.fill('Panel bar persistence fixture');
  await page.locator('#notes select.location').selectOption('bar');
  assert(await page.evaluate(() => document.querySelector('#note') === window.barNoteNode), 'Moving a form replaced its content');
  await page.reload(); await page.waitForFunction(() => document.querySelector('#panel-list')?.children.length > 0);
  assert(await page.locator('#notes').getAttribute('placement') === 'bar', 'Reload lost bar placement');
  assert(await note.inputValue() === 'Panel bar persistence fixture', 'Reload lost note content');
  await page.locator('#notes .handle').focus(); await page.locator('#notes .handle').press('ArrowDown');
  const welcome = page.locator('#welcome');
  const geometry = () => welcome.evaluate(node => Object.fromEntries(['--x','--y','--w','--h'].map(key=>[key,node.style.getPropertyValue(key).trim()])));
  const desktopPosition = await geometry();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Mobile overflow');
  assert(await page.locator('#welcome').evaluate(node => node.getBoundingClientRect().top >= Number.parseFloat(document.querySelector('#workspace').style.getPropertyValue('--panel-bar-height'))), 'Mobile stack overlaps the top bar');
  const mobilePosition = await geometry();
  assert(JSON.stringify(mobilePosition) === JSON.stringify(desktopPosition), 'Responsive stack changed stored geometry on mobile: '+JSON.stringify({desktopPosition,mobilePosition}));
  const boxes = await page.locator('base-panel[placement=bar]:not([hidden])').evaluateAll(nodes => nodes.map(node => { const b = node.getBoundingClientRect(); return { x: b.x, right: b.right, y: b.y }; }));
  assert(boxes.every(box => box.x >= 0 && box.right <= 391), 'Mobile bar panel exceeds owner');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.waitForTimeout(200);
  const restoredPosition = await geometry();
  assert(JSON.stringify(restoredPosition) === JSON.stringify(desktopPosition), 'Responsive stack overwrote floating geometry: '+JSON.stringify({desktopPosition,mobilePosition,restoredPosition}));
  assert(await welcome.getAttribute('layout') !== 'stack', 'Desktop did not restore floating presentation');
  const restoredBounds = await welcome.boundingBox();
  const ownerBounds = await page.locator('#workspace').boundingBox();
  assert(restoredBounds && ownerBounds && Math.abs(restoredBounds.y-ownerBounds.y-parseFloat(desktopPosition['--y']))<=1, 'Desktop did not restore rendered Y coordinate');
  // Named arrangements use the same mounted workspace and preserve independent geometry.
  const configuration = page.getByRole('combobox', { name: 'Workspace configuration', exact: true });
  await page.evaluate(() => {
    window.configurationNoteNode = document.querySelector('#note');
    window.configurationLibraryNode = document.querySelector('#feature-library');
  });
  await note.fill('Configuration switching retains this draft');
  const defaultGeometry = await geometry();
  await configuration.selectOption('library');
  assert(await page.locator('#feature-library').getAttribute('hidden') === null, 'Library configuration did not reveal existing tool');
  await page.locator('#welcome select.location').selectOption('right');
  assert(await welcome.getAttribute('edge') === 'right', 'Alternate arrangement did not change');
  await configuration.selectOption('default');
  assert(await welcome.getAttribute('edge') === null, 'Default arrangement lost its placement');
  assert(JSON.stringify(await geometry()) === JSON.stringify(defaultGeometry), 'Default arrangement lost its requested geometry');
  assert(await page.evaluate(() => document.querySelector('#note') === window.configurationNoteNode && document.querySelector('#feature-library') === window.configurationLibraryNode), 'Configuration switch replaced mounted nodes');
  assert(await note.inputValue() === 'Configuration switching retains this draft', 'Configuration switch lost draft');
  await configuration.selectOption('library');
  assert(await welcome.getAttribute('edge') === 'right', 'Alternate arrangement lost its placement');
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#startup-status').hidden);
  assert(await configuration.inputValue() === 'library', 'Reload lost selected configuration');
  assert(await welcome.getAttribute('edge') === 'right', 'Reload lost active geometry');
  await configuration.selectOption('default');
  assert(await welcome.getAttribute('edge') === null, 'Reload lost inactive geometry');
  assert(await note.inputValue() === 'Configuration switching retains this draft', 'Reload lost shared draft');
  // Configuration references are presentation defaults, not a separate feature host.
  await page.waitForFunction(() => document.querySelector('#feature-library input[type=search]') && document.querySelector('#feature-host button'));
  await configuration.selectOption('library');
  const search = page.getByRole('searchbox', {name:'Search PanelBase library'});
  await search.fill('button');
  await page.evaluate(() => { window.configurationSearchNode = document.querySelector('#feature-library input[type=search]'); });
  await configuration.selectOption('features');
  assert(await page.locator('#feature-host').getAttribute('hidden') === null, 'Feature configuration did not show its existing tool');
  assert(await page.locator('#feature-library').getAttribute('hidden') !== null, 'First visit retained unrelated Library presentation');
  await configuration.selectOption('library');
  assert(await search.inputValue() === 'button', 'Library search state lost on switch');
  assert(await page.evaluate(() => window.configurationSearchNode === document.querySelector('#feature-library input[type=search]')), 'Library tool was remounted');
  await configuration.selectOption('features');
  assert(await page.locator('#feature-host').getAttribute('hidden') === null, 'Returning to Features lost its arrangement');
  await configuration.selectOption('default');
  // Game tools bind to the same project and survive configuration switches and reload.
  await configuration.selectOption('game');
  await page.getByRole('textbox',{name:'Project name'}).fill('World fixture');
  await page.locator('#game-create').click();
  await page.getByRole('textbox',{name:'Tile name'}).fill('Grass');
  await page.locator('#game-add-tile').click();
  await page.getByRole('textbox',{name:'Scene name'}).fill('Room');
  await page.getByRole('spinbutton',{name:'Scene width'}).fill('2');
  await page.getByRole('spinbutton',{name:'Scene height'}).fill('2');
  await page.locator('#game-add-scene').click();
  await page.locator('#game-scene-panel [data-cell="0"]').click();
  assert(await page.locator('#game-scene-panel [data-cell="0"]').getAttribute('aria-label')==='Cell 1, 1: Grass','Game paint failed');
  await configuration.selectOption('default');
  assert(await page.locator('#game-scene-panel').getAttribute('hidden')!==null,'Game tool leaked into default configuration');
  await configuration.selectOption('game');
  assert(await page.locator('#game-scene-panel [data-cell="0"]').getAttribute('aria-label')==='Cell 1, 1: Grass','Switch lost game record');
  await page.reload();
  await page.locator('#game-scene-panel [data-cell="0"]').waitFor();
  assert(await configuration.inputValue()==='game','Reload lost Game Developer configuration');
  assert(await page.locator('#game-scene-panel [data-cell="0"]').getAttribute('aria-label')==='Cell 1, 1: Grass','Reload lost painted cell');
  await configuration.selectOption('default');
  // Legacy snapshots retain their content and layout while new header panels get defaults.
  await page.evaluate(() => localStorage.setItem('base-workspace-v1', JSON.stringify({ version: 2, note: 'Legacy draft', panels: [{ id: 'notes', x: '600px', y: '100px', hidden: false }] })));
  await page.reload(); await page.waitForFunction(() => document.querySelector('#panel-list')?.children.length > 0);
  assert(await page.locator('base-panel[placement=bar]').count() === 6, 'Legacy snapshot lost new header defaults');
  assert(await note.inputValue() === 'Legacy draft', 'Legacy draft lost');
  assert(await page.locator('#notes').evaluate(node => node.style.getPropertyValue('--y')) === '140px', 'Legacy owner coordinates not migrated');
  await note.fill('Legacy draft saved'); await page.reload();
  await page.waitForFunction(() => document.querySelector('#panel-list')?.children.length > 0);
  assert(await page.locator('#notes').evaluate(node => node.style.getPropertyValue('--y')) === '140px', 'Legacy offset applied more than once');
}

