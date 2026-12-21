import {conditionalCalculation} from '../../core/conditional-calculation.js';
export function gameRuleConfiguration(record){
 const p=record.properties;
 if(!p.expression)return null;
 const dimension={unit:p.outputUnit||null,currency:null};
 return conditionalCalculation({version:1,id:'authored-rule',label:record.name,rounding:{places:6,mode:'halfEven',stage:'output'},inputs:(p.inputs||[]).map(i=>i.type==='boolean'?{id:i.id,label:i.label||i.id,type:'boolean'}:{id:i.id,label:i.label||i.id,type:'decimal',dimension:{unit:i.unit||null,currency:null},min:'-1000000000',max:'1000000000',maxPlaces:6}),definitions:[],eligibility:[],outputs:[{id:'result',label:record.name,type:p.outputType||'decimal',...(p.outputType==='boolean'?{}:{dimension}),expression:p.expression}]});
}
