// Existing native library/CDP runner; synthetic memory hosts, no provider I/O.
import {mkdir,writeFile} from 'node:fs/promises';
export async function exerciseCollectionActions({command,evaluate,delay,width}){
 const check=async(expression,message)=>{if(!await evaluate(expression))throw Error('UC-14 native: '+message);};
 async function click(expression,keyboard=false){
  if(keyboard){await evaluate(`(()=>{const n=${expression};if(!n||n.disabled)throw Error('Action control unavailable');n.scrollIntoView({block:'center'});n.focus();})()`);await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,modifiers:0,text:'\r',unmodifiedText:'\r'});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,modifiers:0});}
  else{
   const point=await evaluate(`(()=>{const n=${expression};if(!n||n.disabled)throw Error('Action control unavailable');n.scrollIntoView({block:'center'});const r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
   if(width<600){await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
   else for(const type of ['mousePressed','mouseReleased'])await command('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
  }await delay(80);
 }
 await evaluate(`(async()=>{window.actionImports={...await import('./components/collection-builder.js'),...await import('./presets/collection-action-examples.js')};window.actionHost=document.createElement('section');actionHost.style.cssText='max-width:700px;width:100%;padding:8px;box-sizing:border-box';document.body.prepend(actionHost);window.actionButton=label=>[...actionView.querySelectorAll('button')].find(n=>n.textContent===label);})()`);
 if(width<600)await command('Emulation.setTouchEmulationEnabled',{enabled:true});
 const failures=[];
 try{
  for(let i=0;i<3;i++){
   await evaluate(`(()=>{const e=actionImports.COLLECTION_ACTION_EXAMPLES[${i}];window.actionBuilder=actionImports.createCollectionBuilder(e.config);const read=()=>{const s=actionBuilder.snapshot();return {scopeId:'native-fixture',collectionId:e.id,revision:s.revision,sourceRevision:s.sourceRevision,entries:s.draft.entries,inputValid:s.inputValid,canApply:s.draft.canApply&&!s.stale};};window.actionFixture=actionImports.createSyntheticCollectionAction(e,read);window.actionView=actionImports.createCollectionActionPreview(actionFixture.action,actionFixture.adapters);window.actionListener=()=>actionView.refresh();actionBuilder.addEventListener('collection-state',actionListener);actionHost.append(actionBuilder,actionView);})()`);
   try{
    await click('actionButton("Review action")',width>=600);
    await check('actionView.snapshot().phase==="reviewed"','Review failed');
    // Editing through the actual native control invalidates the reviewed identities/quantities.
    await evaluate('actionBuilder.querySelector("input[type=number]").focus()');
    for(const type of ['keyDown','keyUp'])await command('Input.dispatchKeyEvent',{type,key:'ArrowUp',code:'ArrowUp',windowsVirtualKeyCode:38});await delay(60);
    await check('actionView.snapshot().phase==="stale"&&actionButton("Confirm synthetic action").disabled','Native edit retained confirmation');
    await click('actionButton("Review action")');await click('actionButton("Confirm synthetic action")',width>=600);
    await check('actionView.snapshot().phase==="settled"&&actionView.snapshot().result.cumulativeRows[0].status==="succeeded"','Host result missing');
    if(i===2){await check('actionView.snapshot().result.cumulativeRows[1].status==="unknown"','Lost outcome became safe failure');await click('actionButton("Review eligible retries")');await check('actionView.snapshot().preview.rows.length===1&&actionView.snapshot().preview.rows[0].id==="workshops-3"','Unrelated retry included success/unknown');await click('actionButton("Confirm synthetic action")');await check('actionView.snapshot().result.cumulativeRows[1].status==="unknown"','Unrelated retry discarded uncertainty');await click('actionButton("Check outcome")');await check('actionView.snapshot().result.cumulativeRows.every(row=>row.status==="succeeded")','Original attempt reconciliation failed after unrelated retry');}
    if(i===0){await click('actionButton("Review eligible retries")');await check('actionView.snapshot().preview.rows.every(r=>r.id!==actionImports.COLLECTION_ACTION_EXAMPLES['+i+'].id+"-1")','Retry included success');await click('actionButton("Confirm synthetic action")');await check('actionView.snapshot().result.cumulativeRows.every(r=>r.status==="succeeded")','Eligible retry did not settle');}
    await check('actionFixture.calls.get(actionImports.COLLECTION_ACTION_EXAMPLES['+i+'].id+"-1")===1','Successful effect repeated');
    await check('document.documentElement.scrollWidth<=innerWidth+1','Horizontal overflow');
    await mkdir(new URL('../.local/uc14/',import.meta.url),{recursive:true});const capture=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/uc14/domain-${i}-${width}.png`,import.meta.url),Buffer.from(capture.data,'base64'));
    console.log(`${width}px PASS UC-14 domain ${i}: native ${width<600?'touch':'keyboard/pointer'} review, stale guard, explicit confirmation, outcomes and success/retry isolation`);
   }catch(error){failures.push(`domain ${i}: ${error.message}`);}finally{await evaluate('actionBuilder.removeEventListener("collection-state",actionListener);actionView.dispose();actionBuilder.dispose();actionHost.replaceChildren();');}
  }
  await evaluate(`(()=>{const e=actionImports.COLLECTION_ACTION_EXAMPLES[0];window.actionBuilder=actionImports.createCollectionBuilder(e.config);const read=()=>{const s=actionBuilder.snapshot();return {scopeId:'cancel-fixture',collectionId:e.id,revision:s.revision,sourceRevision:s.sourceRevision,entries:s.draft.entries,inputValid:s.inputValid,canApply:s.draft.canApply};};window.actionFixture=actionImports.createSyntheticCollectionAction(e,read);window.actionDispatches=0;actionFixture.adapters.onApply=()=>{actionDispatches++;return new Promise(resolve=>window.actionRelease=resolve);};window.actionView=actionImports.createCollectionActionPreview(actionFixture.action,actionFixture.adapters);actionHost.append(actionView);})()`);
  try{
   await click('actionButton("Review action")');await click('actionButton("Confirm synthetic action")');await check('actionDispatches===1','Pending host not invoked');await click('actionButton("Cancel waiting")');
   await check('actionView.snapshot().result.cumulativeRows.every(r=>r.status==="unknown"&&!r.retryable)','Native cancel claimed rollback/safe retry');
   await evaluate('actionView.dispose();actionRelease({});');await delay(50);await check('!actionView.childNodes.length&&actionDispatches===1','Late callback restored disposed content');
   console.log(`${width}px PASS UC-14 native cancellation: dispatched effects remain unknown, no retry/reversal, disposal ignores late callbacks`);
  }catch(error){failures.push('cancellation: '+error.message);}finally{await evaluate('actionView.dispose();actionBuilder.dispose();actionHost.replaceChildren();delete window.actionDispatches;delete window.actionRelease;');}
  if(failures.length)throw Error(failures.join('\n'));
 }finally{await evaluate('actionHost.remove();for(const k of ["actionImports","actionHost","actionButton","actionBuilder","actionFixture","actionView","actionListener"])delete window[k];');if(width<600)await command('Emulation.setTouchEmulationEnabled',{enabled:false});}
}
