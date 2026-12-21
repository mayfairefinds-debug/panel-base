import test from 'node:test';
import assert from 'node:assert/strict';
import {conditionalCalculation,evaluateConditionalCalculation as run,CONDITIONAL_CALCULATION_LIMITS as L} from '../dist/core/conditional-calculation.js';
const scalar={unit:null,currency:null},usd={unit:null,currency:'USD'},g={unit:'g',currency:null};
const dec=(value,dimension=scalar)=>({literal:{type:'decimal',value,dimension}}),bool=value=>({literal:{type:'boolean',value}}),choice=value=>({literal:{type:'choice',value}}),ref=name=>({ref:name}),op=(name,...args)=>({op:name,args});
const input=(id,dimension=scalar)=>({id,label:id,type:'decimal',dimension,min:'-1000000000',max:'1000000000',maxPlaces:6});
const config=(expression=dec('0'),patch={})=>({version:1,id:'calculation',label:'Calculation',rounding:{places:2,mode:'halfEven',stage:'output'},inputs:[],definitions:[],eligibility:[],outputs:[{id:'result',label:'Result',type:'decimal',dimension:scalar,expression}],...patch});
const value=(expression,patch={},values={})=>run(config(expression,patch),values).outputs[0];
const booleanConfig=expression=>config(expression,{outputs:[{id:'result',label:'Result',type:'boolean',expression}]});
const clone=value=>structuredClone(value);

test('canonical exact decimals, no binary rounding drift, frozen copied snapshots and empty eligibility',()=>{
 const source=config(op('add',dec('0.1'),dec('0.2'))),before=clone(source),normalized=conditionalCalculation(source),result=run(normalized);
 assert.equal(result.status,'valid');assert.equal(result.eligibility.status,'eligible');assert.equal(result.outputs[0].value,'0.30');assert(Object.isFrozen(result.outputs[0].reasons));assert(Object.isFrozen(normalized.outputs[0].expression));assert.deepEqual(source,before);assert.deepEqual(conditionalCalculation(normalized),normalized);
 assert.equal(value(op('div',dec('1'),dec('3'))).value,'0.33');assert.equal(value(op('mul',dec('0'),dec('-1'))).value,'0.00');
});
test('rounding ties and signed values follow all five explicit modes',()=>{
 for(const [raw,expected] of [['1.005',['1.00','1.01','1.00','1.00','1.01']],['-1.005',['-1.00','-1.01','-1.00','-1.01','-1.00']],['1.015',['1.02','1.02','1.01','1.01','1.02']]]){
  for(const [index,mode]of ['halfEven','halfAwayFromZero','towardZero','floor','ceil'].entries())assert.equal(value(dec(raw),{rounding:{places:2,mode,stage:'output'}}).value,expected[index],raw+' '+mode);
 }
 assert.equal(value(dec('-0.000001'),{rounding:{places:0,mode:'towardZero',stage:'output'}}).value,'0');
});
test('operation rounding differs from output rounding and final-output overrides never change shared definitions',()=>{
 const expression=op('mul',op('div',dec('1'),dec('3')),dec('3'));
 assert.equal(value(expression).value,'1.00');assert.equal(value(expression,{rounding:{places:2,mode:'halfEven',stage:'operation'}}).value,'0.99');
 const source=config(ref('fraction'),{definitions:[{id:'fraction',expression:op('div',dec('1'),dec('3'))}],outputs:[
  {id:'a',label:'A',type:'decimal',dimension:scalar,expression:ref('fraction')},
  {id:'b',label:'B',type:'decimal',dimension:scalar,expression:ref('fraction'),rounding:{places:4,mode:'ceil'}},
 ]});
 const result=run(source);assert.deepEqual(result.outputs.map(o=>o.value),['0.33','0.3334']);assert.equal(result.execution.definitions,1);
 source.rounding.stage='operation';assert.deepEqual(run(source).outputs.map(o=>o.value),['0.33','0.3300']);
 source.outputs[1].rounding.stage='output';assert.throws(()=>conditionalCalculation(source));
});
test('missing/null inputs remain unknown, zero and false are valid, all supplied values/IDs validate',()=>{
 const source=config(ref('amount'),{inputs:[input('amount'),{id:'allowed',label:'Allowed',type:'boolean'},{id:'mode',label:'Mode',type:'choice',options:[{id:'cash',label:'Cash'}]}]});
 for(const values of [{},{amount:null}])assert.equal(run(source,values).status,'unknown');
 assert.equal(run(source,{amount:'0',allowed:false,mode:'cash'}).outputs[0].value,'0.00');
 for(const amount of [0,Infinity,NaN,'','1e3',' 1','+1','00','0.0000001',undefined,{},true])assert.equal(run(source,{amount}).status,'invalid',String(amount));
 assert.equal(run(source,{amount:'1',allowed:'true'}).status,'invalid');assert.equal(run(source,{amount:'1',mode:'credit'}).status,'invalid');
 assert.equal(run(source,{amount:'1',unexpected:'2'}).outputs[0].reasons[0].code,'unknown_input');
});
test('strict arithmetic preserves unknown even with zero; known zero division is invalid before unknown propagation',()=>{
 const patch={inputs:[input('missing')]};assert.equal(value(op('mul',dec('0'),ref('missing')),patch).status,'unknown');
 assert.equal(value(op('div',ref('missing'),dec('0')),patch).reasons[0].code,'division_by_zero');
 assert.equal(value(op('div',dec('0'),ref('missing')),patch).status,'unknown');
 for(const expr of [op('add',dec('2'),dec('3')),op('sub',dec('2'),dec('3')),op('min',dec('2'),dec('-3'),dec('4')),op('max',dec('2'),dec('-3'),dec('4'))])assert.equal(value(expr).status,'valid');
 assert.equal(value(op('min',dec('2'),dec('-3'),dec('4'))).value,'-3.00');
});
test('all comparison and logical operators are strict and runtime branches short-circuit',()=>{
 const invalid=op('eq',op('div',dec('1'),dec('0')),dec('0')),unknown=op('eq',ref('missing'),dec('0'));
 const check=expr=>run({...booleanConfig(expr),inputs:[input('missing')]}).outputs[0];
 for(const [expr,expected]of [[op('eq',dec('1'),dec('1.0')),true],[op('neq',dec('1'),dec('2')),true],[op('lt',dec('-1'),dec('0')),true],[op('lte',dec('1'),dec('1')),true],[op('gt',dec('2'),dec('1')),true],[op('gte',dec('2'),dec('2')),true],[op('eq',choice('cash'),choice('cash')),true],[op('not',bool(false)),true]])assert.equal(check(expr).value,expected);
 assert.equal(check(op('and',bool(false),invalid)).value,false);assert.equal(check(op('or',bool(true),invalid)).value,true);
 assert.equal(check(op('and',unknown,bool(false))).value,false);assert.equal(check(op('or',unknown,bool(true))).value,true);
 assert.equal(check(op('and',unknown,bool(true))).status,'unknown');assert.equal(check(op('or',unknown,bool(false))).status,'unknown');
 assert.equal(check(op('and',invalid,bool(false))).status,'invalid');assert.equal(check(op('not',unknown)).status,'unknown');
 assert.equal(value(op('if',bool(true),dec('5'),op('div',dec('1'),dec('0')))).value,'5.00');
 assert.equal(value(op('if',unknown,dec('5'),op('div',dec('1'),dec('0'))),{inputs:[input('missing')]}).status,'unknown');
});
test('eligibility precedence invalid > ineligible > unknown > eligible; output false is not ineligibility',()=>{
 const gate=(id,test)=>({id,test,reason:id+' not satisfied'}),unknown=op('eq',ref('missing'),dec('1')),invalid=op('eq',op('div',dec('1'),dec('0')),dec('1'));
 const source=config(op('div',dec('1'),dec('0')),{inputs:[input('missing')],eligibility:[gate('no',bool(false)),gate('unknown',unknown)]});
 let result=run(source);assert.equal(result.status,'ineligible');assert.deepEqual(result.eligibility.checks.map(g=>g.status),['fail','unknown']);assert(result.outputs[0].reasons.some(r=>r.message==='no not satisfied'));
 source.eligibility.push(gate('bad',invalid));assert.equal(run(source).status,'invalid');source.eligibility=[gate('unknown',unknown)];assert.equal(run(source).status,'unknown');
 assert.equal(run(booleanConfig(bool(false))).status,'valid');
 source.eligibility=[gate('no',bool(false))];assert.equal(run(source,{missing:'bogus'}).status,'invalid');
});
test('dimensions match exactly; supported scalar products and dimensional cancellation work',()=>{
 const expr=op('mul',dec('2',usd),dec('0.5'));
 assert.equal(run(config(expr,{outputs:[{id:'money',label:'Money',type:'decimal',dimension:usd,expression:expr}]})).outputs[0].value,'1.00');
 assert.equal(value(op('div',dec('4',g),dec('2',g))).value,'2.00');
 for(const expr of [op('add',dec('1',usd),dec('1',g)),op('mul',dec('2',g),dec('2',g)),op('div',dec('2'),dec('2',g)),op('eq',dec('1',g),dec('1')),op('if',bool(true),dec('1'),dec('1',g))])assert.throws(()=>conditionalCalculation(config(expr)));
 assert.throws(()=>conditionalCalculation(config(op('if',bool(true),dec('1'),ref('typo')))));
 assert.throws(()=>conditionalCalculation(config(op('if',bool(true),dec('1'),op('add',dec('1',usd),dec('1',g))))));
});
test('numerical boundaries reject overflow before later reduction and honor declared precision/bounds',()=>{
 assert.equal(value(dec('1000000000')).value,'1000000000.00');assert.equal(value(dec('-1000000000')).value,'-1000000000.00');
 assert.throws(()=>conditionalCalculation(config(dec('1000000000.000001'))));
 assert.equal(value(op('sub',op('add',dec('1000000000'),dec('1')),dec('1'))).reasons[0].code,'numeric_range');
 const bounded={...input('n'),min:'0',max:'10',maxPlaces:2};
 assert.equal(value(ref('n'),{inputs:[bounded]},{n:'10'}).status,'valid');assert.equal(value(ref('n'),{inputs:[bounded]},{n:'10.01'}).status,'invalid');assert.equal(value(ref('n'),{inputs:[bounded]},{n:'1.000'}).status,'invalid');
 for(const rounding of [{places:7,mode:'halfEven',stage:'output'},{places:2,mode:'other',stage:'output'},{places:2,mode:'floor',stage:'other'}])assert.throws(()=>conditionalCalculation(config(dec('1'),{rounding})));
});
test('reduced rational complexity is bounded at 256 bits, including tiny values that never overflow magnitude',()=>{
 let tiny=dec('0.000001');for(let i=1;i<12;i++)tiny=op('mul',tiny,dec('0.000001'));
 const atLimit=op('div',tiny,dec('65536')),overLimit=op('div',tiny,dec('131072'));
 assert.equal((10n**72n*65536n).toString(2).length,256);assert.equal(value(atLimit).status,'valid');assert.equal(value(atLimit).value,'0.00');assert.equal(value(atLimit).rounded,true);
 assert.equal(value(overLimit).reasons[0].code,'rational_limit');assert.equal(value(op('sub',dec('1'),atLimit)).status,'valid');
});
test('named definitions validate all dependencies/cycles and cache only within one invocation',()=>{
 const source=config(ref('a'),{definitions:[{id:'a',expression:ref('b')},{id:'b',expression:ref('a')}]});assert.throws(()=>conditionalCalculation(source));
 source.definitions=[{id:'a',expression:dec('1')},{id:'unused',expression:ref('absent')}];assert.throws(()=>conditionalCalculation(source));
 let heavy=ref('n');for(let i=0;i<30;i++)heavy=op('add',heavy,dec('1')); // Balanced below: depth contract rejects this chain.
 assert.throws(()=>conditionalCalculation(config(heavy,{inputs:[input('n')]})));
 const tree=(level,leaf)=>level?op('add',tree(level-1,leaf),tree(level-1,leaf)):clone(leaf);
 const cached=config(tree(5,ref('shared')),{inputs:[input('n')],definitions:[{id:'shared',expression:tree(4,ref('n'))}]});
 let result=run(cached,{n:'1'});assert.equal(result.outputs[0].value,'512.00');assert.equal(result.execution.definitions,1);assert(result.execution.operations<256);
 result=run(cached,{n:'2'});assert.equal(result.outputs[0].value,'1024.00');
});
test('expanded reference depth, operation count, node count and collection bounds are enforced',()=>{
 const tree=depth=>depth?op('eq',tree(depth-1),tree(depth-1)):bool(true);
 const atLimit=booleanConfig(op('not',tree(8)));const result=run(atLimit);assert.equal(result.status,'valid');assert.equal(result.execution.operations,256);assert.equal(result.execution.nodes,512);
 assert.throws(()=>conditionalCalculation(booleanConfig(op('not',atLimit.outputs[0].expression))));
 const many=Array.from({length:16},(_,i)=>{let expression=bool(true);for(let j=0;j<14;j++)expression=op('not',expression);return {id:'out'+i,label:'Out',type:'boolean',expression};});
 const defs=count=>Array.from({length:count},(_,i)=>({id:'d'+i,expression:op('not',bool(true))}));
 conditionalCalculation(config(dec('0'),{outputs:many,definitions:defs(32)}));assert.throws(()=>conditionalCalculation(config(dec('0'),{outputs:many,definitions:defs(33)})));
 const definitions=Array.from({length:16},(_,i)=>({id:'d'+i,expression:i?ref('d'+(i-1)):dec('0')}));assert.throws(()=>conditionalCalculation(config(ref('d15'),{definitions})));
 assert.throws(()=>conditionalCalculation(config(dec('0'),{inputs:Array.from({length:33},(_,i)=>input('x'+i))})));
 assert.throws(()=>conditionalCalculation(config(dec('0'),{definitions:defs(65)})));
 assert.throws(()=>conditionalCalculation(config(dec('0'),{outputs:Array.from({length:17},(_,i)=>({...config().outputs[0],id:'o'+i}))})));
 assert.throws(()=>conditionalCalculation(config(dec('0'),{eligibility:Array.from({length:17},(_,i)=>({id:'g'+i,test:bool(true),reason:'Reason'}))})));
});
test('data-only validation rejects accessors without running them, cycles, symbols and executable/configuration extras',()=>{
 let accessed=0;const source=config();Object.defineProperty(source,'evil',{enumerable:true,get(){accessed++;return 'x';}});assert.throws(()=>conditionalCalculation(source));assert.equal(accessed,0);
 for(const patch of [{execute:()=>1},{version:2},{id:'bad.path'},{definitions:[{id:'same',expression:dec('0')},{id:'same',expression:dec('1')}]},{inputs:[input('amount')],definitions:[{id:'amount',expression:dec('1')}]}])assert.throws(()=>conditionalCalculation({...config(),...patch}));
 const cyclic=config();cyclic.outputs[0].expression=cyclic;assert.throws(()=>conditionalCalculation(cyclic));
 const symbolic=config();symbolic[Symbol('x')]=true;assert.throws(()=>conditionalCalculation(symbolic));
 const large=config(dec('1'),{inputs:Array.from({length:32},(_,i)=>({id:'choice'+i,label:'c'.repeat(200),type:'choice',options:Array.from({length:16},(_,j)=>({id:'v'+j,label:'x'.repeat(200)}))}))});assert.throws(()=>conditionalCalculation(large));
 assert.equal(L.magnitude,1000000000);assert(Object.isFrozen(L));
});

test('retail, manufacturing and education configurations share one independently callable evaluator',async()=>{
 const {CONDITIONAL_CALCULATION_EXAMPLES:examples}=await import('../dist/presets/conditional-calculation-examples.js');
 for(const [index,expected]of ['60.00','280.000','86.0'].entries()){
  const example=examples[index],before=JSON.stringify(example),result=run(example.config,example.values);
  assert.equal(result.status,'valid');assert.equal(result.outputs[0].value,expected);assert.equal(JSON.stringify(example),before);
  const values=clone(example.values);delete values[example.config.inputs[0].id];assert.equal(run(example.config,values).status,'unknown');
  values[example.config.inputs[0].id]='bad';assert.equal(run(example.config,values).status,'invalid');
 }
 assert.equal(run(examples[0].config,{...examples[0].values,eligible:false}).status,'ineligible');
 assert.equal(run(examples[1].config,{...examples[1].values,capacity:'200'}).status,'ineligible');
 assert.equal(run(examples[2].config,{...examples[2].values,complete:false}).status,'ineligible');
 assert.equal(run(examples[2].config,examples[2].values).execution.definitions,1);
});

test('supplied getters are rejected without execution and output failures do not erase independent valid outputs',()=>{
 const source=config(ref('n'),{inputs:[input('n')]}),values={};let calls=0;Object.defineProperty(values,'n',{enumerable:true,get(){calls++;return '1';}});
 assert.equal(run(source,values).status,'invalid');assert.equal(calls,0);
 const outputs=[{...config().outputs[0],id:'a',expression:op('div',dec('1'),dec('0'))},{...config().outputs[0],id:'b',expression:dec('4')}];
 const result=run(config(dec('0'),{outputs}));assert.equal(result.status,'invalid');assert.deepEqual(result.outputs.map(item=>[item.status,item.value]),[['invalid',null],['valid','4.00']]);
});

test('configuration byte boundary is exact UTF-8 and cannot be raised by supplied limits',()=>{
 const source=config(dec('0'),{inputs:Array.from({length:32},(_,i)=>({id:'c'+i,label:'x',type:'choice',options:Array.from({length:4},(_,j)=>({id:'v'+j,label:'x'}))}))});
 const slots=[source,...source.inputs,...source.inputs.flatMap(item=>item.options),...source.outputs];
 let remaining=L.bytes-new TextEncoder().encode(JSON.stringify(source)).length;
 for(const slot of slots){const add=Math.min(L.label-slot.label.length,remaining);slot.label+='x'.repeat(add);remaining-=add;}
 assert.equal(remaining,0);assert.equal(new TextEncoder().encode(JSON.stringify(source)).length,L.bytes);conditionalCalculation(source);
 const last=slots.find(slot=>slot.label.length<200);last.label+='x';assert.throws(()=>conditionalCalculation(source));
 last.label=last.label.slice(0,-1)+'é';assert.throws(()=>conditionalCalculation(source));
 assert.throws(()=>conditionalCalculation({...config(),limits:{bytes:999999}}));
});
test('expanded depth 16 accepts, 17 rejects; operator arity and input precision reject malformed configuration',()=>{
 let expression=dec('0');for(let i=1;i<16;i++)expression=op('add',expression,dec('0'));
 assert.equal(value(expression).status,'valid');assert.throws(()=>conditionalCalculation(config(op('add',expression,dec('0')))));
 for(const expr of [op('not',bool(true),bool(false)),op('add',dec('1')),op('if',bool(true),dec('1')),op('min',...Array.from({length:9},()=>dec('0')))])assert.throws(()=>conditionalCalculation(booleanConfig(expr)));
 assert.throws(()=>conditionalCalculation(config(ref('n'),{inputs:[{...input('n'),maxPlaces:7}]})));
 assert.equal(value(dec('0.000001'),{rounding:{places:6,mode:'halfEven',stage:'output'}}).value,'0.000001');
 const source=config(ref('constructor'),{inputs:[input('constructor')]});assert.equal(run(source,JSON.parse('{"constructor":"3"}')).outputs[0].value,'3.00');
 assert.equal(run(source,{constructor:'not-a-decimal'}).outputs[0].reasons[0].path,'inputs.constructor');
});

test('malformed non-index numeric array properties never become calculation arguments',()=>{
 const args=new Array(2);args['4294967295']=dec('1');args['4294967296']=dec('2');
 const keys=Reflect.ownKeys(args),source=config({op:'add',args});
 assert.throws(()=>conditionalCalculation(source));assert.throws(()=>run(source));
 assert.deepEqual(Reflect.ownKeys(args),keys);assert.equal(args.length,2);assert.equal(Object.hasOwn(args,'0'),false);assert.equal(Object.hasOwn(args,'1'),false);
});
test('sparse arrays reject leading, interior and trailing holes without filling them',()=>{
 for(const missing of [0,1,2]){
  const args=[dec('1'),dec('2'),dec('3')];delete args[missing];
  assert.throws(()=>conditionalCalculation(config({op:'min',args})));assert.equal(Object.hasOwn(args,String(missing)),false);
 }
 const definitions=new Array(1);assert.throws(()=>conditionalCalculation(config(dec('0'),{definitions})));
});
test('noncanonical index names reject even when they compensate for a missing canonical index',()=>{
 for(const key of ['01','00','-0','+0','1.0','1e0','-1','4294967295','999999999999999999999999']){
  const args=new Array(2);args[0]=dec('1');args[key]=dec('2');
  assert.throws(()=>conditionalCalculation(config({op:'add',args})),key);assert.equal(Object.hasOwn(args,'1'),false);
 }
});
test('extra string, numeric and symbol array properties reject for dense and otherwise empty arrays',()=>{
 for(const key of ['extra','01','4294967295',Symbol('extra')]){
  const args=[dec('1'),dec('2')];args[key]=dec('3');assert.throws(()=>conditionalCalculation(config({op:'add',args})));
  const definitions=[];definitions[key]={id:'hidden',expression:dec('1')};assert.throws(()=>conditionalCalculation(config(dec('0'),{definitions})));
 }
});
test('accessor-backed canonical array indices reject without invoking getters or setters',()=>{
 let reads=0,writes=0;
 const args=[dec('1'),dec('2')];Object.defineProperty(args,'1',{enumerable:true,get(){reads++;return dec('2');},set(){writes++;}});
 assert.throws(()=>conditionalCalculation(config({op:'add',args})));assert.equal(reads,0);assert.equal(writes,0);
 const definitions=[{id:'value',expression:dec('1')}];Object.defineProperty(definitions,'0',{get(){reads++;return {id:'value',expression:dec('1')};}});
 assert.throws(()=>conditionalCalculation(config(ref('value'),{definitions})));assert.equal(reads,0);
});
test('valid dense arrays preserve index order and valid schema-permitted empty arrays stay empty',()=>{
 const args=[dec('3'),dec('1'),dec('2')],source=config({op:'min',args}),normalized=conditionalCalculation(source);
 assert.deepEqual(normalized.outputs[0].expression.args,args);assert.equal(run(normalized).outputs[0].value,'1.00');
 for(const key of ['inputs','definitions','eligibility'])assert.deepEqual(normalized[key],[]);
 assert.equal(run(normalized).eligibility.status,'eligible');assert.throws(()=>conditionalCalculation({...source,outputs:[]}));
 const frozen=config({op:'add',args:Object.freeze([dec('1'),dec('2')])});assert.equal(run(frozen).outputs[0].value,'3.00');
 const hidden=[dec('1'),dec('2')];Object.defineProperty(hidden,'0',{enumerable:false});assert.equal(value({op:'add',args:hidden}).value,'3.00');
});
