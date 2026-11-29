import { evaluateConditionalCalculation } from '../core/conditional-calculation.js';
import { CONDITIONAL_CALCULATION_EXAMPLES } from './conditional-calculation-examples.js';

// Fictional session-only host fixtures, never a provider, connector or action registry.
export const COLLECTION_ACTION_EXAMPLES=Object.freeze([
 {id:'equipment',label:'Synthetic equipment allocation',mode:'independent',outcomes:['succeeded','failed','not-dispatched']},
 {id:'documents',label:'Synthetic document label assignment',mode:'atomic',outcomes:['succeeded','succeeded','succeeded']},
 {id:'workshops',label:'Synthetic workshop seat requests',mode:'independent',outcomes:['succeeded','unknown','not-dispatched']},
].map(example=>Object.freeze({...example,config:{label:example.label,sourceRevision:'source-1',items:[1,2,3].map(n=>({id:`${example.id}-${n}`,label:`${example.label} ${n}`})),entries:[1,2,3].map(n=>({id:`${example.id}-${n}`,quantity:1}))}})));

export function createSyntheticCollectionAction(example,getSelection){
 let revision='source-1',authorized=true,latest=null,last=null;let effects=new Map();const calls=new Map(),unresolved=new Map();
 const action={version:1,id:example.id,revision:'action-1',label:example.label,confirmLabel:'Confirm synthetic action',operation:null,parameters:{},timeoutMs:15000};
 const reason=message=>({code:'synthetic',message});
 const adapters={
  getSelection,
  prepare(request,{signal}){
   signal.throwIfAborted();const selection=request.selection;
   latest={request:structuredClone(request),previewId:crypto.randomUUID(),sourceRevision:revision,mode:example.mode,rows:selection.entries.filter(row=>request.entryIds.includes(row.id)).map(row=>{
    const estimate=example.id==='equipment'?evaluateConditionalCalculation(CONDITIONAL_CALCULATION_EXAMPLES[1].config,CONDITIONAL_CALCULATION_EXAMPLES[1].values).outputs[0].value:null;
    return {...row,sourceVersion:revision,state:authorized?'ready':'blocked',reasons:authorized?[]:[reason('Synthetic authorization revoked')],fields:[{label:estimate?'Configured material allowance':'Requested quantity',type:'decimal',value:estimate??String(row.quantity),unit:estimate?'g':null,currency:null}]};
   })};const {request:_,...preview}=latest;return preview;
  },
  onApply(confirmation,{signal}){
   signal.throwIfAborted();
   if(!authorized||!latest||confirmation.previewId!==latest.previewId||confirmation.sourceRevision!==revision||JSON.stringify(getSelection())!==JSON.stringify(latest.request.selection))throw new Error('Synthetic current source/authorization changed before dispatch');
   const entries=latest.rows.map(({id,quantity})=>({id,quantity}));
   if(JSON.stringify(entries)!==JSON.stringify(confirmation.entries)||confirmation.actionId!==action.id||confirmation.actionRevision!==action.revision)throw new Error('Synthetic reviewed plan changed');
   const staged=new Map(effects);
   const rows=confirmation.entries.map(row=>{
    if(effects.has(row.id))throw new Error('Synthetic host refuses duplicate successful/uncertain effects');
    const index=example.config.entries.findIndex(entry=>entry.id===row.id),status=confirmation.retryOf?'succeeded':example.outcomes[index];
    if(status!=='not-dispatched')calls.set(row.id,(calls.get(row.id)??0)+1);
    if(status==='succeeded'||status==='unknown')staged.set(row.id,row.quantity);
    return {...row,status,retryable:status==='failed'||status==='not-dispatched',reason:status==='succeeded'?null:reason('Synthetic '+status),receipt:status==='succeeded'?'synthetic-'+row.id:null};
   });
   // Atomic fixture commits one staged memory state; it never claims remote transactions.
   if(example.mode!=='atomic'||rows.every(row=>row.status==='succeeded'))effects=staged;
   last={previewId:confirmation.previewId,attemptId:confirmation.attemptId,mode:example.mode,rows};if(rows.some(row=>row.status==='unknown'))unresolved.set(last.attemptId,last);return structuredClone(last);
  },
  reconcile(attempt,{signal}){
   signal.throwIfAborted();const receipt=last?.attemptId===attempt.attemptId?last:unresolved.get(attempt.attemptId);if(!authorized||!receipt)throw new Error('Synthetic outcome lookup unavailable');
   const result={...structuredClone(receipt),rows:receipt.rows.map(row=>row.status==='unknown'?{...row,status:effects.has(row.id)?'succeeded':'failed',retryable:!effects.has(row.id),reason:effects.has(row.id)?null:reason('Synthetic host confirmed no effect'),receipt:effects.has(row.id)?'synthetic-'+row.id:null}:row)};unresolved.delete(attempt.attemptId);return result;
  },
 };
 return {action,adapters,calls,changeSource:()=>{revision='source-'+crypto.randomUUID();},revoke:()=>{authorized=false;},effects:()=>new Map(effects)};
}
