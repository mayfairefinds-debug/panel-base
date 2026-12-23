// Native controls against the actual configuration, plus independently injected consumers.
export async function exerciseGameDesigner(page,baseURL,assert){
 await page.goto(baseURL+'/');
 const config=page.getByRole('combobox',{name:'Workspace configuration'});await config.selectOption('game');
 await page.locator('#game-project-panel input[aria-label="Project name"]').fill('World acceptance');await page.locator('#game-create').click();
 await page.locator('#game-bank-panel input[aria-label="Tile name"]').fill('Grass');await page.locator('#game-add-tile').click();
 const world=page.locator('#game-scene-panel');
 await world.getByRole('textbox',{name:'Scene name',exact:true}).fill('Field');await world.getByRole('spinbutton',{name:'Scene width'}).fill('2');await world.getByRole('spinbutton',{name:'Scene height'}).fill('2');await page.locator('#game-add-scene').click();
 await world.locator('[data-cell="0"]').click();await world.getByRole('combobox',{name:'Scene tool'}).selectOption('select');await world.locator('[data-cell="0"]').click();
 async function open(id){for(let i=0;i<8&&await page.locator('base-panel[id^=game-][edge][open]').count();i++)await page.keyboard.press('Escape');const panel=page.locator('#'+id);if(await panel.getAttribute('open')===null)await panel.locator('base-tab').click();await panel.evaluate(p=>p.raise());}
 const inspector=page.locator('#game-inspector-panel');await open('game-inspector-panel');
 await inspector.getByRole('spinbutton',{name:'Height / elevation'}).fill('0');await inspector.getByRole('combobox',{name:'Cell walkable override'}).selectOption('false');await inspector.getByRole('button',{name:'Apply properties'}).click();
 let saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('panelbase-game-project-v2')).projects[0]);
 assert(saved.scenes[0].overrides[0].height===0&&saved.scenes[0].overrides[0].walkable===false,'Inspector failed zero / false override');assert(saved.tiles[0].walkable===true,'Cell editing changed shared definition');
 await inspector.getByRole('textbox',{name:'Climate',exact:true}).fill('Wet draft');
 await world.locator('[data-cell="1"]').evaluate(n=>n.click());await world.locator('[data-cell="0"]').evaluate(n=>n.click());
 assert(await inspector.getByRole('textbox',{name:'Climate',exact:true}).inputValue()==='Wet draft','Selection lost dirty inspector draft');
 await config.selectOption('default');await config.selectOption('game');
 assert(await inspector.getByRole('textbox',{name:'Climate',exact:true}).inputValue()==='Wet draft','Configuration switch lost draft');
 await inspector.getByRole('button',{name:'Review draft against current record'}).click();await inspector.getByRole('button',{name:'Apply properties'}).click();assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('panelbase-game-project-v2')).projects[0].scenes[0].overrides[0].climate)==='Wet draft','Reviewed CTX draft did not apply');
 await inspector.evaluate(p=>{if(p.hasAttribute('open'))p.toggle();});await world.evaluate(p=>p.raise());
 await world.getByText('Authoring levels and reusable structures',{exact:true}).click();
 await world.getByRole('textbox',{name:'New level name'}).fill('Detail');await world.getByRole('spinbutton',{name:'Cell size in project units'}).fill('0.25');await world.getByRole('button',{name:'Add authoring level'}).click();
 const level=world.getByRole('combobox',{name:'Authoring level'});const detailId=await level.locator('option').last().getAttribute('value');await level.selectOption(detailId);await world.getByRole('combobox',{name:'Scene tool'}).selectOption('paint');await world.locator('[data-cell="3"]').click();
 await world.getByRole('slider',{name:'World zoom'}).fill('16');assert(await level.inputValue()==='base','Zoom did not change edit resolution');
 saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('panelbase-game-project-v2')).projects[0]);assert(saved.scenes[0].frames[0].cells[3]!==null&&saved.scenes[0].cells[3]===null,'Grid switch destroyed or mixed cells');
 const definitions=page.locator('#game-definitions-panel');await open('game-definitions-panel');
 await definitions.getByRole('combobox',{name:'Definition kind'}).selectOption('item');await definitions.getByRole('textbox',{name:'Definition name'}).fill('Bead');await definitions.getByRole('button',{name:'Create definition',exact:true}).click();
 await definitions.getByRole('combobox',{name:'Definition kind'}).selectOption('recipe');await definitions.getByRole('textbox',{name:'Definition name'}).fill('Mala');await definitions.getByRole('button',{name:'Add component'}).click();
 const bead=await page.evaluate(()=>JSON.parse(localStorage.getItem('panelbase-game-project-v2')).projects[0].records.find(r=>r.name==='Bead').id);
 await definitions.getByRole('combobox',{name:'Component item'}).selectOption(bead);await definitions.getByRole('spinbutton',{name:'Component quantity'}).fill('108');await definitions.getByRole('button',{name:'Create definition',exact:true}).click();
 assert(await definitions.getByRole('button',{name:'Mala',exact:true}).count()===1,'Definition bank did not show created recipe');
 await definitions.getByRole('combobox',{name:'Definition kind'}).selectOption('rule');await definitions.getByRole('textbox',{name:'Definition name'}).fill('Quality rule');await definitions.getByRole('button',{name:'Add rule input'}).click();
 await definitions.getByRole('textbox',{name:'Rule input ID',exact:true}).fill('XP');
 const expression=definitions.locator('[data-game-field="expression"]');await expression.getByRole('combobox',{name:'Expression node'}).first().selectOption('mul');await expression.getByRole('combobox',{name:'Expression node'}).nth(1).selectOption('input');await expression.getByRole('textbox',{name:'Expression input ID'}).fill('XP');await expression.getByRole('combobox',{name:'Expression node'}).nth(2).selectOption('decimal');await expression.getByRole('textbox',{name:'Expression decimal'}).fill('2');await definitions.getByRole('button',{name:'Create definition',exact:true}).click();
 assert(await definitions.getByRole('button',{name:'Quality rule',exact:true}).count()===1,'Conditional rule form did not save');
 await definitions.getByRole('combobox',{name:'Definition kind'}).selectOption('growth');await definitions.getByRole('textbox',{name:'Definition name'}).fill('Authored XP milestones');
 await definitions.getByRole('button',{name:'Add XP sample',exact:true}).click();await definitions.getByRole('spinbutton',{name:'XP sample input',exact:true}).fill('0');await definitions.getByRole('spinbutton',{name:'XP sample output',exact:true}).fill('1');
 await definitions.getByRole('button',{name:'Add XP sample',exact:true}).click();await definitions.getByRole('spinbutton',{name:'XP sample input',exact:true}).last().fill('100');await definitions.getByRole('spinbutton',{name:'XP sample output',exact:true}).last().fill('2');
 assert(await definitions.locator('[data-game-field="milestones"] svg').count()>0,'Authored XP chart absent');await definitions.getByRole('button',{name:'Create definition',exact:true}).click();assert(await definitions.getByRole('button',{name:'Authored XP milestones',exact:true}).count()===1,'XP milestones did not save');
 await definitions.getByRole('combobox',{name:'Definition kind'}).selectOption('item');await definitions.getByRole('textbox',{name:'Definition name'}).fill('Retained new item');await world.locator('[data-cell="1"]').evaluate(n=>n.click());await definitions.getByRole('button',{name:'Create definition',exact:true}).click();assert(await definitions.getByRole('textbox',{name:'Definition name'}).inputValue()==='Retained new item','Stale creation lost draft');await definitions.getByRole('button',{name:'Review new definition target'}).click();await definitions.getByRole('button',{name:'Create definition',exact:true}).click();assert(await definitions.getByRole('button',{name:'Retained new item',exact:true}).count()===1,'Reviewed new definition did not save');
 const notebook=page.locator('#game-notebook-panel');await open('game-notebook-panel');await notebook.getByRole('textbox',{name:'Definition name'}).fill('Research');await notebook.getByRole('textbox',{name:'Notebook / research'}).fill('Original design research');await notebook.getByRole('button',{name:'Create definition',exact:true}).click();
 const preview=page.locator('#game-preview-panel');await open('game-preview-panel');const mala=await page.evaluate(()=>JSON.parse(localStorage.getItem('panelbase-game-project-v2')).projects[0].records.find(r=>r.name==='Mala').id);await preview.getByRole('combobox',{name:'Preview recipe'}).selectOption(mala);
 await preview.getByRole('textbox',{name:'Scenario XP',exact:true}).fill('5');
 const before=await page.evaluate(()=>localStorage.getItem('panelbase-game-project-v2'));await preview.getByRole('button',{name:'Run isolated preview'}).click();assert((await preview.locator('[aria-label="Preview results"]').textContent()).includes('108'),'Preview did not expose missing assembly components');assert(await page.evaluate(()=>localStorage.getItem('panelbase-game-project-v2'))===before,'Preview mutated project');assert((await preview.locator('[aria-label="Preview results"]').textContent()).includes('10.000000'),'Authored expression was not evaluated');
 await preview.getByRole('textbox',{name:'Scenario XP',exact:true}).fill('10');await preview.getByRole('button',{name:'Run isolated preview'}).click();assert(await preview.getByLabel('Captured scenario comparison',{exact:true}).count()===1,'Scenario comparison absent');assert(await page.evaluate(()=>localStorage.getItem('panelbase-game-project-v2'))===before,'Comparison mutated project');
 await preview.getByRole('textbox',{name:'Scenario name',exact:true}).fill('Novice mala');await preview.getByRole('button',{name:'Save scenario as new definition'}).click();assert(await preview.getByRole('combobox',{name:'Saved design scenario'}).locator('option').count()===2,'Scenario inputs did not save');
 await preview.getByRole('button',{name:'Export runtime handoff'}).click();assert(JSON.parse(await preview.getByRole('textbox',{name:'Runtime handoff'}).inputValue()).format==='panelbase-game-design-handoff','Handoff export failed');
 const graphPanel=page.locator('#game-flowchart-panel');await open('game-flowchart-panel');await graphPanel.getByRole('button',{name:'Open current project graph',exact:true}).click();await graphPanel.getByRole('button',{name:'Add node',exact:true}).click();await graphPanel.getByRole('button',{name:'Save graph',exact:true}).click();await graphPanel.getByRole('status').filter({hasText:'Saved',exact:true}).waitFor();await graphPanel.getByRole('button',{name:'Open current project graph',exact:true}).click();assert(await graphPanel.getByRole('button',{name:'New node',exact:true}).count()===1,'Native housed graph did not reopen');
 await page.locator('#game-project-panel').evaluate(p=>p.raise());await page.locator('#game-project-panel').getByRole('button',{name:'Export backup',exact:true}).click();const backup=await page.getByRole('textbox',{name:'Project backup',exact:true}).inputValue();
 await page.evaluate(()=>localStorage.removeItem('panelbase-game-project-v2'));await page.reload();await config.selectOption('game');for(let i=0;i<8&&await page.locator('base-panel[id^=game-][edge][open]').count();i++)await page.keyboard.press('Escape');await page.getByRole('textbox',{name:'Project backup',exact:true}).fill(backup);await page.getByRole('button',{name:'Import as separate project'}).click();
 const restored=await page.evaluate(()=>JSON.parse(localStorage.getItem('panelbase-game-project-v2')).projects[0]);assert(JSON.stringify(restored)===JSON.stringify(JSON.parse(backup).project),'Browser backup / import round trip differs');await page.reload();await page.locator('#game-scene-panel [data-cell="0"]').waitFor();
 // Test separate consumer mounts with identical record IDs; never touch authoritative browser projects.
 const isolation=await page.evaluate(async()=>{
  const {gameProjectRepository}=await import('./tools/game/game-project.js'),{createGameSource}=await import('./tools/game/game-source.js'),{mountGameInspectorPanel}=await import('./tools/game/game-inspector-panel.js');
  const make=()=>{const data=new Map();return createGameSource(gameProjectRepository({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}),{makeId:()=> 'same'});};
  const a=make(),b=make();a.create('A');b.create('B');const one=document.createElement('section'),two=document.createElement('section');document.body.append(one,two);const stopA=mountGameInspectorPanel(one,a),stopB=mountGameInspectorPanel(two,b);
  const input=two.querySelector('input[aria-label="Name"]');input.value='B draft';input.dispatchEvent(new Event('input',{bubbles:true}));a.edit(a.snapshot,{type:'rename',kind:'project',name:'A changed'});
  const retained=input.value==='B draft'&&b.snapshot.project.name==='B',foreign=a.edit(b.snapshot,{type:'rename',kind:'project',name:'Wrong'});
  stopA();stopB();a.dispose();b.dispose();one.remove();two.remove();return retained&&!foreign;
 });assert(isolation,'Independent injected contexts leaked identity or drafts');
 await world.getByRole('combobox',{name:'Scene tool'}).selectOption('select');await world.locator('[data-cell="0"]').evaluate(n=>n.click());await open('game-inspector-panel');await page.screenshot({path:new URL('../.local/browser/game-designer.png',import.meta.url).pathname});
 console.log('PASS game designer: cell inspector/drafts, grid zoom, structured recipe/notebook, isolated preview, full backup/import/reload and independent scopes.');
}

export async function exerciseScopedGameIntegration(page,baseURL,assert){
 await page.goto(baseURL+'/');const configuration=page.getByRole('combobox',{name:'Workspace configuration'});await configuration.selectOption('game');
 await page.getByRole('textbox',{name:'Project name',exact:true}).fill('Real game context');await page.locator('#game-create').click();
 const before=await page.evaluate(()=>localStorage.getItem('panelbase-game-project-v2'));
 await configuration.selectOption('features');
 const features=page.locator('#feature-host');await features.evaluate(p=>p.raise());
 await features.getByRole('button',{name:'Open synthetic context panels',exact:true}).click();await page.locator('#feature-ctx_finance').waitFor();
 const viewer=page.locator('#feature-ctx_viewer'),hierarchy=page.locator('#feature-ctx_hierarchy'),inspector=page.locator('#feature-ctx_inspector'),inventory=page.locator('#feature-ctx_inventory'),finance=page.locator('#feature-ctx_finance');
 for(const [panel,text] of [[inspector,'Project B draft'],[inventory,'Inventory draft'],[finance,'Tax draft']]){await panel.evaluate(p=>p.raise());await panel.getByRole('textbox',{name:'Independent session draft'}).fill(text);}
 await viewer.evaluate(p=>p.raise());await viewer.getByRole('button',{name:'Select other',exact:true}).click();
 assert((await hierarchy.locator('output').textContent()).includes('project-a / other'),'Shared CTX viewer and hierarchy did not synchronize');assert((await inspector.locator('output').textContent()).includes('project-b / same'),'Independent project B context was retargeted');assert((await inventory.locator('output').textContent()).includes('inventory / sample / same'),'Inventory context was retargeted');assert((await finance.locator('output').textContent()).includes('finance / sample / same'),'Finance context was retargeted');
 await configuration.selectOption('game');assert(await page.evaluate(()=>localStorage.getItem('panelbase-game-project-v2'))===before,'Synthetic selection mutated real game records');
 assert(await inspector.evaluate(el=>el.querySelector('[aria-label="Independent session draft"]').value)==='Project B draft','Configuration switch lost independent draft');
 await configuration.selectOption('features');await features.evaluate(p=>p.raise());await viewer.evaluate(el=>{el.hidden=false;el.raise?.();});await viewer.locator('.close').click();
 await features.getByRole('button',{name:'Remove synthetic context panels',exact:true}).click();assert(await page.locator('[id^="feature-ctx_"]').count()===0,'CTX removal left mounted consumers');
 await features.getByRole('button',{name:'Open synthetic context panels',exact:true}).click();await page.locator('#feature-ctx_finance').waitFor();assert((await page.locator('#feature-ctx_hierarchy output').textContent()).includes('project-a / other'),'Reopened consumer did not retain source selection');
 await features.evaluate(p=>p.raise());await features.getByRole('button',{name:'Remove synthetic context panels',exact:true}).click();
 await configuration.selectOption('game');await page.locator('#game-project-panel').evaluate(p=>p.raise());assert((await page.locator('#game-project-panel').textContent()).includes('Real game context'),'Real project binding was lost');
 console.log('PASS combined CTX/WD: shared synthetic A, independent B/inventory/finance, real game preservation, drafts, config switching and remove/reopen.');
}

export async function exerciseRecoveredCapabilities(page,baseURL,assert){
 await page.goto(baseURL+'/');await page.getByRole('combobox',{name:'Workspace configuration'}).selectOption('game');
 const manager=page.locator('#game-project-panel'),world=page.locator('#game-scene-panel');
 await manager.getByRole('textbox',{name:'Project name',exact:true}).fill('Recovery owner');await manager.getByRole('button',{name:'Create project',exact:true}).click();
 await manager.getByText('Recover legacy map / seed references',{exact:true}).click();
 const legacy=manager.getByRole('textbox',{name:'Legacy recovery JSON'}),promote=manager.getByRole('button',{name:'Promote reviewed recovery as separate project'});
 const map={name:'Recovered fixture',width:3,height:2,ground_data:[0,1,0,1,1,0],zone_data:[0,1,0,0,1,2],collision_data:[0,1,0,0,0,0],objects_data:[{id:'well',x:1,y:1,w:1,h:1,action:'battle'}]};
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('panelbase-game-project-v2')));
 const before=JSON.stringify(await saved());await legacy.fill(JSON.stringify(map));await manager.getByRole('button',{name:'Stage legacy recovery',exact:true}).click();await promote.waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('#game-project-panel button')?.disabled);
 await page.waitForFunction(()=>[...document.querySelectorAll('#game-project-panel button')].some(b=>b.textContent==='Promote reviewed recovery as separate project'&&!b.disabled));
 assert(JSON.stringify(await saved())===before,'Staging wrote project data');
 await manager.getByRole('button',{name:'Export staged backup'}).click();assert((await manager.getByRole('textbox',{name:'Project backup',exact:true}).inputValue()).includes('legacy-map-reference'),'Staged export missing provenance');
 await promote.click();let state=await saved();assert(state.projects.length===2,'Promotion replaced existing project');const recovered=state.projects.find(p=>p.id===state.activeId);assert(recovered.records.some(r=>r.description.includes('battle')),'Action reference lost');
 await world.evaluate(p=>p.raise());await world.getByRole('combobox',{name:'Scene tool'}).selectOption('rectangle');await world.locator('[data-cell="0"]').click();await world.locator('[data-cell="5"]').click();
 state=await saved();assert(state.projects.find(p=>p.id===state.activeId).scenes[0].cells.every(v=>v===null),'Rectangle erase was not atomic');
 await world.getByRole('button',{name:'Undo project edit'}).click();state=await saved();assert(state.projects.find(p=>p.id===state.activeId).scenes[0].cells.every(v=>v!==null),'Undo did not restore grid');
 await world.getByRole('button',{name:'Redo project edit'}).click();state=await saved();assert(state.projects.find(p=>p.id===state.activeId).scenes[0].cells.every(v=>v===null),'Redo failed');
 const bank=page.locator('#game-bank-panel');await bank.evaluate(p=>p.raise());await bank.getByRole('button',{name:'Legacy ground 0 · blocked',exact:true}).click();await world.evaluate(p=>p.raise());
 await world.getByRole('combobox',{name:'Scene tool'}).selectOption('line');await world.locator('[data-cell="0"]').focus();await page.keyboard.press('Enter');await world.locator('[data-cell="5"]').focus();await page.keyboard.press('Enter');
 state=await saved();assert(state.projects.find(p=>p.id===state.activeId).scenes[0].cells.filter(v=>v!==null).length===3,'Native keyboard line failed');
 await world.getByRole('combobox',{name:'Scene tool'}).selectOption('fill');await world.locator('[data-cell="0"]').click();state=await saved();assert(state.projects.find(p=>p.id===state.activeId).scenes[0].cells[0]==='legacy-ground-0','Native connected fill failed');
 await manager.evaluate(p=>p.raise());await manager.getByRole('combobox',{name:'Recovery format'}).selectOption('seed');
 const seed={format:'panelbase-legacy-seed-stage',version:1,sourceHash:'a'.repeat(64),records:[{sourceId:'SEED_ABILITIES:hit',collection:'SEED_ABILITIES',legacyId:'hit',data:{power:900}}]};
 await legacy.fill(JSON.stringify(seed));await manager.getByRole('button',{name:'Stage legacy recovery',exact:true}).click();await page.waitForFunction(()=>[...document.querySelectorAll('#game-project-panel button')].some(b=>b.textContent==='Promote reviewed recovery as separate project'&&!b.disabled));
 await promote.click();state=await saved();assert(state.projects.length===3&&state.projects.find(p=>p.id===state.activeId).records[0].kind==='note','Seed promotion activated mechanics or lost projects');
 await manager.getByRole('button',{name:'Export backup',exact:true}).click();const backup=await manager.getByRole('textbox',{name:'Project backup',exact:true}).inputValue();await page.reload();await page.getByRole('combobox',{name:'Workspace configuration'}).selectOption('game');await page.locator('#game-project-panel').getByRole('button',{name:'Export backup',exact:true}).click();assert(await page.locator('#game-project-panel').getByRole('textbox',{name:'Project backup',exact:true}).inputValue()===backup,'Reload changed reference backup');
}
