// Native interactions on the existing library fixture; no provider or storage access.
import { mkdir, writeFile } from 'node:fs/promises';

export async function exerciseSessionCollections({command,evaluate,delay,width}){
 await evaluate(`(async()=>{
  const {createCollectionManager}=await import('./components/collection-manager.js');
  const {COLLECTION_BUILDER_EXAMPLES:examples}=await import('./presets/collection-builder-examples.js');
  const fixture=document.createElement('section');fixture.style.cssText='width:100%;max-width:900px;padding:8px;box-sizing:border-box';document.body.prepend(fixture);
  window.sessionCollectionFixture=fixture;
  window.sessionCollections=createCollectionManager(examples.equipment,{collections:[{id:'parts',name:'Parts',config:examples.equipment},{id:'jewelry',name:'Jewelry',config:examples.jewelry}],onApply:async()=>false});
  fixture.append(window.sessionCollections);
  window.sessionOriginalQuantity=window.sessionCollections.querySelector('input[type=number]');
 })()`);
 const state=()=>evaluate('window.sessionCollections.snapshot()');
 const check=async(expression,message)=>{if(!await evaluate(expression))throw Error('UC-11 native: '+message);};
 const active='window.sessionCollections.querySelector("[data-collection-builder]:not([hidden])")';
 const button=label=>`[...window.sessionCollections.querySelectorAll('button')].find(node=>node.textContent===${JSON.stringify(label)}&&!node.closest('[hidden]'))`;
 async function click(expression){
  const point=await evaluate(`(()=>{const node=${expression};if(!node||node.disabled)throw Error('Control unavailable');node.scrollIntoView({block:'center'});const r=node.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if(width<600){await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  else{await command('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});await command('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});}
  await delay(80);
 }
 async function fill(expression,value){
  await evaluate(`(${expression}).focus()`);
  await command('Input.dispatchKeyEvent',{type:'keyDown',key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2});
  await command('Input.dispatchKeyEvent',{type:'keyUp',key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2});
  await command('Input.insertText',{text:value});
 }
 async function select(index){
  await evaluate("window.sessionCollections.querySelector('select[aria-label=\"Select collection\"]').focus()");
  for(const key of ['Home',...Array(index).fill('ArrowDown'),'Enter']){
   await command('Input.dispatchKeyEvent',{type:'keyDown',key});await command('Input.dispatchKeyEvent',{type:'keyUp',key});
  }
  await delay(80);
 }
 if(width<600)await command('Emulation.setTouchEmulationEnabled',{enabled:true});
 try{
  await fill(`${active}.querySelector('input[type=number]')`,'3');
  await click(`${active}.querySelector('[data-item-id="equipment-2"] .collection-title')`);
  await check(`${active}.snapshot().draft.units===4`,'native catalog activation did not add the supplied record');
  await select(1);await check('window.sessionCollections.snapshot().selectedId==="jewelry"','native selection failed');
  await select(0);await check(`${active}.querySelector('input[type=number]')===window.sessionOriginalQuantity&&window.sessionOriginalQuantity.value==='3'`,'switch lost control/draft');
  await fill("window.sessionCollections.querySelector('input[aria-label=\"Collection name\"]')",'Renamed parts');await click(button('Rename collection'));
  await check('window.sessionCollections.snapshot().collections[0].id==="parts"&&window.sessionCollections.snapshot().collections[0].name==="Renamed parts"','rename changed identity');
  await click(button('Duplicate collection'));const copy=(await state()).selectedId;
  await check(`${active}.snapshot().draft.units===4&&[...${active}.querySelectorAll('button')].find(node=>node.textContent==='Undo').disabled`,'copy lost draft or inherited history');
  await fill(`${active}.querySelector('input[type=number]')`,'2');await click(button('Apply collection'));
  await check(`${active}.snapshot().dirty&&${active}.snapshot().applied[0].quantity===3`,'rejected Apply changed applied state');
  await click(button('Remove collection'));await check('window.sessionCollections.querySelector("dialog").matches(":modal")','missing discard confirmation');
  await click(button('Keep collection'));await check(`window.sessionCollections.snapshot().selectedId===${JSON.stringify(copy)}`,'cancel discarded collection');
  await click(button('Remove collection'));await click(button('Discard collection'));await check('window.sessionCollections.snapshot().collections.length===2','confirm removal failed');
  await evaluate(`(async()=>{const {COLLECTION_BUILDER_EXAMPLES:e}=await import('./presets/collection-builder-examples.js');window.sessionCollections.refreshSource('parts',{items:e.equipment.items.filter(item=>item.id!=='equipment-1'),sourceRevision:'native-refresh'});})()`);
  await click(button('Review source changes'));await check(`${active}.snapshot().draft.unavailableIds[0]==='equipment-1'&&[...${active}.querySelectorAll('button')].find(node=>node.textContent==='Apply collection').disabled`,'unavailable reference was substituted or could Apply');
  await evaluate('window.sessionCollections.scrollIntoView({block:"start"})');await delay(100);
  await mkdir(new URL('../.local/uc11/',import.meta.url),{recursive:true});
  const capture=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/uc11/session-${width}.png`,import.meta.url),Buffer.from(capture.data,'base64'));
  await click(`${active}.querySelector('[aria-label="Remove equipment-1"]')`);await check(`${active}.snapshot().draft.unavailableIds.length===0&&${active}.snapshot().draft.entries[0].id==='equipment-2'`,'explicit reference removal failed');
  await fill("window.sessionCollections.querySelector('input[aria-label=\"Collection name\"]')",'New session list');await click(button('Create collection'));
  await check(`${active}.snapshot().draft.entries.length===0`,'Create reused another draft');
  await check('document.documentElement.scrollWidth<=innerWidth+1','phone layout overflowed');
  console.log(`${width}px PASS UC-11 native ${width<600?'touch':'pointer'}/keyboard create/select/rename/duplicate/remove, failed Apply and source refresh`);
 }finally{
  await evaluate('window.sessionCollections.dispose();window.sessionCollectionFixture.remove();delete window.sessionCollections;delete window.sessionCollectionFixture;delete window.sessionOriginalQuantity;');
  if(width<600)await command('Emulation.setTouchEmulationEnabled',{enabled:false});
 }
}
