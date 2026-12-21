import { DataChannel } from '../core/data.js';

const decimal=(id,unit)=>({id,label:id,type:'decimal',dimension:{unit,currency:null},min:'-1000000',max:'1000000',maxPlaces:2});
const examples=[
 {id:'equipment',label:'Synthetic equipment availability',inputs:[decimal('available','units'),decimal('required','units')],expression:{op:'gte',args:[{ref:'available'},{ref:'required'}]},values:{available:'0',required:'1'},trigger:{mode:'transition',initial:'baseline',minimumSequenceGap:1,maxPerEpisode:1},response:'delivered'},
 {id:'environment',label:'Synthetic environmental threshold',inputs:[decimal('temperature','C'),decimal('limit','C')],expression:{op:'gte',args:[{ref:'temperature'},{ref:'limit'}]},values:{temperature:'26',limit:'25'},trigger:{mode:'transition',initial:'notify',minimumSequenceGap:1,maxPerEpisode:1},response:'dispatched'},
 {id:'documents',label:'Synthetic document review',inputs:[{id:'reviewed',label:'Reviewed',type:'boolean'}],expression:{op:'not',args:[{ref:'reviewed'}]},values:{reviewed:false},trigger:{mode:'matching',initial:'baseline',minimumSequenceGap:2,maxPerEpisode:2},response:'failed'},
];
// Data configurations and labeled memory hosts, not a provider or notification service.
export const CONDITIONAL_SUBSCRIPTION_EXAMPLES=Object.freeze(examples.map(example=>Object.freeze({...example,config:{version:1,id:example.id,revision:'definition-1',label:example.label,sourceId:example.id,predicate:{version:1,id:example.id,label:example.label,rounding:{places:2,mode:'halfEven',stage:'output'},inputs:example.inputs,definitions:[],eligibility:[],outputs:[{id:'matches',label:'Matches',type:'boolean',expression:example.expression}]},bindings:example.inputs.map(input=>({inputId:input.id,fieldId:input.id})),trigger:example.trigger,notification:{targetId:'synthetic-local',title:example.label,body:'Synthetic session feedback only; review the supplied source.',operation:null}}})));

export function createSyntheticSubscriptionHost(example,owner={type:'session',id:'synthetic-subscriptions'}){
 const source=new DataChannel({sourceId:example.id,owner,revision:'r0',sequence:0,values:structuredClone(example.values)});let authorized=true,response=example.response;const calls=[];
 const adapters={sources:new Map([[example.id,source]]),authorize:async context=>authorized&&context.owner.type===owner.type&&context.owner.id===owner.id,
  deliver(request,{signal,onDispatched}){
   signal.throwIfAborted();if(!authorized||request.owner.id!==owner.id||request.source.revision!==source.snapshot.revision||request.source.sequence!==source.snapshot.sequence)throw new Error('Synthetic source/authorization changed');
   calls.push({requestId:request.requestId,revision:request.source.revision,sequence:request.source.sequence});if(calls.length>100)calls.shift();
   if(['dispatched','delivered','unknown'].includes(response))onDispatched({requestId:request.requestId,receipt:'synthetic-memory-handoff'});
   return {requestId:request.requestId,status:response,reason:['failed','unknown'].includes(response)?{code:'synthetic',message:'Synthetic '+response+'; no external delivery'}:null,receipt:'synthetic-memory-only'};
  }};
 return {owner,source,adapters,calls,publish(values,overrides={}){const sequence=overrides.sequence??source.snapshot.sequence+1;source.update({sourceId:example.id,owner,revision:overrides.revision??'r'+sequence,sequence,values:structuredClone(values)});},setResponse:value=>{response=value;},revoke:()=>{authorized=false;}};
}
