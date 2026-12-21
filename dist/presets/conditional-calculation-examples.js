// Fictional configurations for one evaluator. No domain calculator or provider action.
const scalar={unit:null,currency:null},usd={unit:null,currency:'USD'},g={unit:'g',currency:null},points={unit:'points',currency:null};
const number=(value,dimension=scalar)=>({literal:{type:'decimal',value,dimension}}),ref=name=>({ref:name}),op=(op,...args)=>({op,args}),choice=value=>({literal:{type:'choice',value}});
const input=(id,label,dimension,min,max,maxPlaces)=>({id,label,type:'decimal',dimension,min,max,maxPlaces});
const output=(id,label,dimension,expression,rounding)=>({id,label,type:'decimal',dimension,expression,...(rounding?{rounding}:{})});
const base=(id,label,places,mode='halfEven')=>({version:1,id,label,rounding:{places,mode,stage:'output'},definitions:[],eligibility:[]});
export const CONDITIONAL_CALCULATION_EXAMPLES=Object.freeze([
 {id:'retail',label:'Retail credit estimate',values:{amount:'100',mode:'credit',cashRate:'0.50',creditRate:'0.70',cap:'60',eligible:true},config:{
  ...base('retail','Fictional non-binding credit estimate',2),
  inputs:[input('amount','Supplied value',usd,'0','1000000',2),{id:'mode',label:'Estimate mode',type:'choice',options:[{id:'cash',label:'Cash'},{id:'credit',label:'Credit'}]},input('cashRate','Cash fraction',scalar,'0','1',6),input('creditRate','Credit fraction',scalar,'0','1',6),input('cap','Configured cap',usd,'0','1000000',2),{id:'eligible',label:'Source eligibility',type:'boolean'}],
  definitions:[{id:'rate',expression:op('if',op('eq',ref('mode'),choice('credit')),ref('creditRate'),ref('cashRate'))}],
  eligibility:[{id:'sourcePermission',test:ref('eligible'),reason:'Source has not marked this estimate eligible.'}],
  outputs:[output('estimate','Estimate',usd,op('max',number('0',usd),op('min',ref('cap'),op('mul',ref('amount'),ref('rate')))))],
 }},
 {id:'manufacturing',label:'Material allowance',values:{mass:'250',material:'fragile',capacity:'10000'},config:{
  ...base('manufacturing','Fictional material allowance',3,'ceil'),
  inputs:[input('mass','Supplied mass',g,'0','1000000',3),{id:'material',label:'Material class',type:'choice',options:[{id:'standard',label:'Standard'},{id:'fragile',label:'Fragile'}]},input('capacity','Configured capacity',g,'0','1000000',3)],
  definitions:[{id:'factor',expression:op('if',op('eq',ref('material'),choice('fragile')),number('1.12'),number('1.05'))}],
  eligibility:[{id:'capacityCheck',test:op('and',op('gt',ref('mass'),number('0',g)),op('lte',ref('mass'),ref('capacity'))),reason:'Mass must be positive and within the supplied capacity.'}],
  outputs:[output('required','Required mass',g,op('mul',ref('mass'),ref('factor')))],
 }},
 {id:'education',label:'Practice-score summary',values:{coursework:'80',lab:'90',complete:true,threshold:'60'},config:{
  ...base('education','Fictional practice-score summary',1),
  inputs:[input('coursework','Coursework points',points,'0','100',2),input('lab','Lab points',points,'0','100',2),{id:'complete',label:'Practice complete',type:'boolean'},input('threshold','Supplied threshold',points,'0','100',2)],
  definitions:[{id:'weighted',expression:op('add',op('mul',ref('coursework'),number('0.4')),op('mul',ref('lab'),number('0.6')))}],
  eligibility:[{id:'completion',test:ref('complete'),reason:'Practice completion has not been confirmed.'}],
  outputs:[output('score','Weighted points',points,ref('weighted')),{id:'meetsThreshold',label:'Meets supplied threshold',type:'boolean',expression:op('gte',ref('weighted'),ref('threshold'))}],
 }},
]);
