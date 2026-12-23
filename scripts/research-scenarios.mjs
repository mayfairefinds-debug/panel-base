// Native controls exercise the same portable tools across unrelated supplied scopes.
export async function exerciseResearchTools(page,baseURL,assert){
 await page.goto(baseURL+'/');await page.locator('#game-project-panel').waitFor({state:'attached'});
 await page.evaluate(async()=>{
  const [{DataChannel},{createDatasetExplorer},{createFlowchart}]=await Promise.all([import('/core/data.js'),import('/components/dataset-explorer.js'),import('/components/flowchart.js')]);
  const host=document.createElement('main');host.id='research-fixture';Object.assign(host.style,{position:'fixed',inset:0,zIndex:999999,overflow:'auto',background:'var(--bg,#20232b)',padding:'12px'});document.body.append(host);
  const scopes=[['world','World', [{id:'a',name:'Grass',value:0},{id:'b',name:'Water',value:null}]],['pokemon','Pokémon fixture',[{id:'a',name:'Pikachu',value:90},{id:'b',name:'Bulbasaur',value:45}]],['inventory','Inventory',[{id:'a',name:'Ring',value:12},{id:'b',name:'Box',value:3}]]];
  const channels=[],tools=[];window.research={channels,tools,selections:[],saved:null,saveMode:'ack',pending:null};
  for(const [scope,title,rows] of scopes){const section=document.createElement('section');section.id='dataset-'+scope;const channel=new DataChannel({scopeId:scope,revision:1,datasets:[{id:'records',title,rows}]});channels.push(channel);const tool=createDatasetExplorer(channel,{onSelect:v=>window.research.selections.push(v)});tools.push(tool);section.append(tool);host.append(section);}
  const graph={id:'g',nodes:[],edges:[]};
  const makeEditor=initial=>createFlowchart(initial,{revision:'v1',save:async(g,{expectedRevision,signal})=>{window.research.expected=expectedRevision;window.research.signal=signal;if(window.research.saveMode==='hold')await new Promise(resolve=>window.research.pending=resolve);if(window.research.saveMode==='deny')return false;window.research.saved=structuredClone(g);return {graphId:g.id,revision:'v2'};}});
  const section=document.createElement('section');section.id='graph-test';const editor=makeEditor(graph);section.append(editor);host.append(section);window.research.editor=editor;window.research.makeEditor=makeEditor;
 });
 const world=page.locator('#dataset-world'),pokemon=page.locator('#dataset-pokemon'),inventory=page.locator('#dataset-inventory');
 await world.getByRole('searchbox',{name:'Filter records',exact:true}).fill('Grass');
 assert(await world.getByRole('combobox',{name:'Inspect record'}).locator('option').count()===2,'Search and inspection selection diverged');
 await world.getByRole('combobox',{name:'Inspect record'}).selectOption('a');
 assert((await world.getByLabel('Record properties').textContent()).includes('0'),'Known zero lost');
 assert((await inventory.getByRole('combobox',{name:'Inspect record'}).locator('option').count())===3,'Independent source changed');
 await pokemon.getByLabel('Sort field',{exact:true}).selectOption('value');await pokemon.getByLabel('Sort direction').selectOption('desc');
 assert((await pokemon.getByLabel('Inspect record').locator('option').allTextContents())[1]==='Pikachu','Typed sort failed');
 await pokemon.getByLabel('Filter field',{exact:true}).selectOption('name');await pokemon.getByRole('textbox',{name:'Filter value',exact:true}).fill('Bulba');
 assert((await pokemon.getByLabel('Inspect record').locator('option').allTextContents()).join('|')==='Select record|Bulbasaur','Scoped field filter failed');
 await world.getByLabel('Representation').selectOption('bar');assert(await world.locator('svg').count()>0,'Compatible graph missing');
 assert(await page.evaluate(()=>window.research.selections[0].scopeId)==='world','Selection lost scope');
 await page.evaluate(()=>window.research.channels[0].update({scopeId:'other-world',revision:2,datasets:[{id:'records',title:'Partial',partial:true,rows:[{id:'a',name:'Other',value:0}]}]}));
 assert((await world.getByRole('status').textContent()).includes('Partial source'),'Partial source hidden');
 assert(await world.getByLabel('Inspect record').inputValue()==='','Scope change retained foreign selection');
 await page.evaluate(()=>window.research.channels[0].update({datasets:[{id:'records',title:'Failed',state:'error',error:'Unavailable fixture'}]}));
 assert((await world.textContent()).includes('Unavailable fixture'),'Source error hidden');
 const g=page.locator('#graph-test');
 await g.getByRole('button',{name:'Add node',exact:true}).click();await g.getByRole('textbox',{name:'Node label',exact:true}).fill('Input');await g.getByRole('button',{name:'Rename',exact:true}).press('Enter');
 await g.getByRole('spinbutton',{name:'Node X',exact:true}).fill('30');await g.getByRole('spinbutton',{name:'Node Y',exact:true}).fill('30');await g.getByRole('button',{name:'Move node',exact:true}).press('Enter');
 const node=g.getByRole('button',{name:'Input',exact:true});await node.scrollIntoViewIfNeeded();const bounds=await node.boundingBox();await page.mouse.move(bounds.x+20,bounds.y+15);await page.mouse.down();await page.mouse.move(bounds.x+65,bounds.y+40,{steps:5});await page.mouse.up();
 assert((await page.evaluate(()=>window.research.editor.snapshot())).nodes[0].x>30,'Pointer move failed');
 await g.getByRole('button',{name:'Add node',exact:true}).click();await g.getByLabel('Connect to node').selectOption({label:'Input'});await g.getByRole('textbox',{name:'Connection label',exact:true}).fill('requires');await g.getByRole('button',{name:'Connect',exact:true}).click();
 assert((await page.evaluate(()=>window.research.editor.snapshot())).edges.length===1,'Relationship authoring failed');
 await page.evaluate(()=>window.research.saveMode='deny');await g.getByRole('button',{name:'Save graph',exact:true}).click();await g.getByRole('status').filter({hasText:'Not saved'}).waitFor();
 assert(await page.evaluate(()=>window.research.editor.isDirty()),'Rejected save cleared draft');
 await page.evaluate(()=>window.research.saveMode='hold');await g.getByRole('button',{name:'Save graph',exact:true}).click();
 await g.getByRole('button',{name:'Add node',exact:true}).click();assert(await g.getByRole('button',{name:'Save graph',exact:true}).isDisabled(),'Concurrent save enabled during edit');
 await page.evaluate(()=>{window.research.saveMode='ack';window.research.pending();});await g.getByRole('status').filter({hasText:'Newer edits remain unsaved'}).waitFor();
 await g.getByRole('button',{name:'Save graph',exact:true}).click();await g.getByRole('status').filter({hasText:'Saved',exact:true}).waitFor();
 assert(!(await page.evaluate(()=>window.research.editor.isDirty())),'Acknowledged save stayed dirty');
 await page.evaluate(()=>{window.research.editor.dispose();const editor=window.research.makeEditor(window.research.saved);window.research.editor=editor;document.querySelector('#graph-test').append(editor);});
 assert((await page.evaluate(()=>window.research.editor.snapshot())).nodes.length===3,'Graph reopen lost content');
 await g.getByRole('button',{name:'Add node',exact:true}).click();await page.evaluate(()=>window.research.saveMode='hold');await g.getByRole('button',{name:'Save graph',exact:true}).click();
 await page.evaluate(()=>{const r=window.research;r.editor.dispose();r.pending();for(const tool of r.tools)tool.dispose();r.channels[0].update({revision:99});});
 assert(await page.evaluate(()=>window.research.signal.aborted),'Disposal did not cancel host lifetime');
 assert(await page.locator('#dataset-world section').count()===0,'Disposed explorer updated');
}

export async function exerciseGameResearchPersistence(page,baseURL,assert){
 await page.goto(baseURL+'/');await page.getByLabel('Workspace configuration',{exact:true}).waitFor();
 // Use the existing live source through independently mounted project/research tools.
 await page.evaluate(async()=>{
  const [{createGameSource},{gameProjectRepository},{mountGameResearchPanels}]=await Promise.all([import('/tools/game/game-source.js'),import('/tools/game/game-project.js'),import('/tools/game/game-research-panels.js')]);
  const source=createGameSource(gameProjectRepository());source.create('Research persistence');
  const host=document.createElement('main');host.id='game-research-fixture';Object.assign(host.style,{position:'fixed',inset:0,zIndex:999999,overflow:'auto',background:'var(--bg,#20232b)',padding:'12px'});const datasetPanel=document.createElement('section'),flowchartPanel=document.createElement('section');host.append(datasetPanel,flowchartPanel);document.body.append(host);
  const dispose=mountGameResearchPanels({datasetPanel,flowchartPanel,source});window.gameResearch={source,dispose};
 });
 const fixture=page.locator('#game-research-fixture');await fixture.getByRole('button',{name:'Open current project graph',exact:true}).click();
 await fixture.getByRole('button',{name:'Add node',exact:true}).click();await fixture.getByRole('textbox',{name:'Node label',exact:true}).fill('Backed up');await fixture.getByRole('button',{name:'Rename',exact:true}).click();await fixture.getByRole('button',{name:'Save graph',exact:true}).click();await fixture.getByRole('status').filter({hasText:'Saved',exact:true}).waitFor();
 const backup=await page.evaluate(()=>window.gameResearch.source.exportBackup());assert(JSON.parse(backup).project.graphs[0].nodes[0].label==='Backed up','Graph absent from complete project backup');
 await fixture.getByRole('button',{name:'Open current project graph',exact:true}).click();assert(await fixture.getByRole('button',{name:'Backed up',exact:true}).count()===1,'Graph reopen lost saved content');
 await fixture.getByRole('button',{name:'Add node',exact:true}).click();await page.evaluate(()=>window.gameResearch.source.create('Other project'));
 await fixture.getByRole('button',{name:'Save graph',exact:true}).click();await fixture.getByRole('status').filter({hasText:'Not saved:'}).waitFor();
 assert(await fixture.getByRole('button',{name:'Backed up',exact:true}).count()===1,'Project switch discarded graph draft');
 await fixture.getByRole('button',{name:'Export graph draft',exact:true}).click();assert((await fixture.getByLabel('Graph draft export').inputValue()).includes('Backed up'),'Stale draft recovery unavailable');
 await page.evaluate(()=>{window.gameResearch.dispose();window.gameResearch.source.dispose();});
 await page.reload();
 const reopened=await page.evaluate(async backup=>{
  const {gameProjectRepository}=await import('/tools/game/game-project.js');const parsed=JSON.parse(backup);const data=new Map();const repo=gameProjectRepository({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});repo.importBackup(backup);return repo.load().graphs;
 },backup);assert(reopened[0].nodes[0].label==='Backed up','Graph import/reload lost document');
}

export async function exerciseCrowdedTabs(page,baseURL,assert){
 await page.goto(baseURL+'/');
 await page.evaluate(async()=>{
  const {PanelWorkspace}=await import('/components/workspace.js');
  const root=document.createElement('main');root.id='crowded-tabs';Object.assign(root.style,{position:'fixed',inset:0,zIndex:999999,background:'var(--bg,#20232b)'});document.body.append(root);
  for(const edge of ['left','right','top','bottom'])for(let i=0;i<8;i++){const panel=document.createElement('base-panel');panel.id='crowded-'+edge+'-'+i;panel.setAttribute('edge',edge);panel.setAttribute('title',edge+' overflow tool '+i);panel.textContent='Retained content '+i;root.append(panel);}
  window.crowdedTabs=new PanelWorkspace(root);
 });
 await page.waitForFunction(()=>document.querySelector('#crowded-right-7').style.getPropertyValue('--tab-lane-offset')&&parseFloat(document.querySelector('#crowded-right-7').style.getPropertyValue('--tab-lane-offset'))>0);
 const geometry=await page.evaluate(()=>[...document.querySelectorAll('#crowded-tabs base-panel')].map(panel=>{const rect=panel.tabElement.getBoundingClientRect();return {id:panel.id,x:rect.x,y:rect.y,right:rect.right,bottom:rect.bottom};}));
 assert(geometry.every(r=>r.x>=-1&&r.y>=-1&&r.right<=390+1&&r.bottom<=844+1),'Crowded tabs escaped phone viewport: '+JSON.stringify(geometry.filter(r=>r.x< -1||r.y< -1||r.right>391||r.bottom>845)));
 for(const edge of ['left','right','top','bottom']){const p=page.locator('#crowded-'+edge+'-7');await p.locator('base-tab').click();assert(await p.getAttribute('open')!==null,'Crowded '+edge+' tab inaccessible');await page.keyboard.press('Escape');}
 await page.setViewportSize({width:1440,height:1000});
 await page.waitForFunction(()=>[...document.querySelectorAll('#crowded-tabs base-panel')].every(p=>p.style.getPropertyValue('--tab-lane-offset')==='0px'&&!p.hasAttribute('layout')));
 assert(await page.locator('#crowded-tabs base-panel').count()===32,'Resize replaced panel identities');
 await page.evaluate(()=>{window.crowdedTabs.dispose();document.querySelector('#crowded-tabs').remove();});
}

export async function exerciseCalculationAuthoring(page,baseURL,assert){
 await page.goto(baseURL+'/');
 await page.evaluate(async()=>{
  const {createCalculationInputsEditor,createCalculationExpressionEditor}=await import('./components/conditional-calculation.js');
  const host=document.createElement('main');host.id='calculation-authoring-fixture';Object.assign(host.style,{position:'fixed',inset:0,zIndex:999999,overflow:'auto',background:'var(--bg)',padding:'12px'});document.body.append(host);window.calculationAuthoring=[];
  for(const [id,unit] of [['inventory','kg'],['world','m']]){
   const root=document.createElement('section');root.id='author-'+id;
   const inputs=createCalculationInputsEditor([{id:'amount',label:'Amount',type:'decimal',unit}]),expression=createCalculationExpressionEditor({op:'if',args:[{literal:{type:'boolean',value:false}},{literal:{type:'decimal',value:'0',dimension:{unit,currency:null}}},{ref:'amount'}]});
   root.append(inputs.root,expression.root);host.append(root);window.calculationAuthoring.push({inputs,expression});
  }
 });
 const inventory=page.locator('#author-inventory');await inventory.getByRole('textbox',{name:'Rule input label',exact:true}).fill('Mass');await inventory.getByRole('button',{name:'Add rule input'}).click();
 await inventory.getByRole('textbox',{name:'Rule input ID',exact:true}).last().fill('enabled');await inventory.getByRole('combobox',{name:'Rule input type',exact:true}).last().selectOption('boolean');
 const values=await page.evaluate(()=>window.calculationAuthoring.map(v=>({inputs:v.inputs.read(),expression:v.expression.read()})));
 assert(values[0].inputs.length===2&&values[0].inputs[1].unit===null&&values[0].inputs[0].label==='Mass','Typed input authoring failed');
 assert(values[1].inputs.length===1&&values[1].inputs[0].label==='Amount'&&values[1].inputs[0].unit==='m','Calculation authoring changed another consumer');
 assert(values.every(v=>v.expression.args[0].literal.value===false&&v.expression.args[1].literal.value==='0'),'AST authoring lost explicit false/zero');
 await inventory.getByRole('button',{name:'Remove rule input'}).last().click();assert(await inventory.getByRole('textbox',{name:'Rule input ID',exact:true}).count()===1,'Input removal failed');
 await page.evaluate(()=>{document.querySelector('#calculation-authoring-fixture').remove();delete window.calculationAuthoring;});
}
