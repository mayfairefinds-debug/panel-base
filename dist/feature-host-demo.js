import {element} from './atoms/ui.js';
import {button} from './atoms/inputs.js';
import {AtomCapabilityRegistry} from './core/atom-capabilities.js';
import {FeatureHost} from './components/feature-host.js';
import {PanelWorkspace} from './components/workspace.js';
import './components/panels.js';

const owner=document.querySelector('#feature-demo-workspace');
const log=document.querySelector('#feature-demo-status');
const registry=new AtomCapabilityRegistry({
 allowWrites:true,
 authorize:({principal,instanceId,operation})=>principal==='demo-owner'&&
  instanceId.startsWith('features/example/')&&['read_state','increment','open','close'].includes(operation)
});
const host=new FeatureHost({
 root:owner,registry,
 grantPermissions:({feature,permissions})=>feature.id==='example.counter'&&permissions.length===0
});
const example={
 id:'example.counter',version:'1.0.0',title:'Counter example',entry:'./trusted-counter.js',
 permissions:[],view:{preferred:'floating',minimumWidth:300,minimumHeight:200},
 operations:[
  {id:'read_state',title:'Read counter',description:'Return the current counter value',effect:'read',
   inputSchema:{type:'object',properties:{},additionalProperties:false},
   outputSchema:{type:'object',properties:{count:{type:'integer'}},required:['count'],additionalProperties:false}},
  {id:'increment',title:'Increment counter',description:'Increase the count by one',effect:'write',
   inputSchema:{type:'object',properties:{},additionalProperties:false},
   outputSchema:{type:'object',properties:{count:{type:'integer'}},required:['count'],additionalProperties:false}}
 ]
};
const empty=input=>Object.keys(input).length===0;
const valid=output=>Number.isInteger(output.count);
const installed=host.install(example,({settings})=>{
 let count=Number.isInteger(settings.start)?settings.start:0;
 const label=element('output',{role:'status'},String(count));
 const node=element('div',{},[
  element('p',{},'This independently supplied factory mounts inside a real PanelBase panel.'),
  element('p',{},['Current count: ',label]),
  button('Increment from feature UI',{onClick:()=>{count++;label.textContent=String(count);}})
 ]);
 const state=()=>({count});
 return {node,actions:{
  read_state:{validateInput:empty,execute:state,validateOutput:valid},
  increment:{validateInput:empty,execute:()=>{count++;label.textContent=String(count);return state();},validateOutput:valid}
 },dispose:()=>node.replaceChildren()};
});
let workspace,instance;
function report(value){log.textContent=typeof value==='string'?value:JSON.stringify(value,null,2);}
async function invoke(operation,instanceId='features/example/actions'){
 try{report(await registry.invoke({instanceId,operation,input:{}},'demo-owner'));}
 catch(error){report('Action denied or failed: '+error.message);}
}
async function mount(){
 if(instance)return report('Already mounted');
 try{instance=await host.mount('example.counter',{id:'example',settings:{start:3}});report('Trusted counter feature mounted in PanelBase.');}
 catch(error){report('Mount failed: '+error.message);}
}
document.querySelector('#feature-demo-mount').addEventListener('click',mount);
document.querySelector('#feature-demo-unmount').addEventListener('click',()=>{host.unmount('example');instance=null;report('Feature unmounted and actions revoked.');});
document.querySelector('#feature-demo-discover').addEventListener('click',async()=>report(await registry.list('demo-owner')));
document.querySelector('#feature-demo-read').addEventListener('click',()=>invoke('read_state'));
document.querySelector('#feature-demo-increment').addEventListener('click',()=>invoke('increment'));
document.querySelector('#feature-demo-open').addEventListener('click',()=>invoke('open','features/example/panel'));
document.querySelector('#feature-demo-close').addEventListener('click',()=>invoke('close','features/example/panel'));
workspace=new PanelWorkspace(owner);
await mount();
window.addEventListener('pagehide',()=>{host.dispose();installed();workspace.dispose();},{once:true});
document.documentElement.dataset.featureHostReady='true';
