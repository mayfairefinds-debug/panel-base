import { CHECKLIST_LAYERS } from './checklist.js';
import { EXTENSIONS } from './extensions.js';
import { capabilityCatalog, filterCapabilities, capabilityReferences, BRIDGE_EXAMPLES } from './capability-catalog.js';
import { element } from './atoms/ui.js';

const entries=capabilityCatalog();
const search=document.querySelector('#capability-search');
const layer=document.querySelector('#capability-layer');
const results=document.querySelector('#capability-results');
const details=document.querySelector('#capability-details');
const count=document.querySelector('#capability-count');
let selected=null;
document.querySelector('#capability-stats').append(
  element('span',{},[element('strong',{},String(CHECKLIST_LAYERS.reduce((n,x)=>n+x.items.length,0))), ' master catalog entries']),
  element('span',{},[element('strong',{},String(EXTENSIONS.length)), ' extensions']),
  element('span',{},[element('strong',{},String(BRIDGE_EXAMPLES.length)), ' local adapter examples']),
  element('span',{},'0 connected remote MCP endpoints')
);
for(const group of BRIDGE_EXAMPLES){
 const card=element('article',{className:'capability-bridge-card'},[
  element('strong',{},group.name),element('small',{},group.example),
  element('p',{},group.note),
  element('code',{},group.operations.join(' · '))
 ]);
 document.querySelector('#bridge-examples').append(card);
}
for(const item of CHECKLIST_LAYERS) layer.append(element('option',{value:item.id},item.label));
layer.append(element('option',{value:'extensions'},'Extensions'));

function showDetail(item){
 selected=item?.id??null;
 details.replaceChildren();
 if(!item){details.append(element('p',{},'No matching component selected.'));return;}
 details.append(
   element('strong',{className:'capability-detail-name'},item.name),
   element('p',{},item.layerName+' / '+item.group),
   element('dl',{},[
    element('dt',{},'Implementation'),element('dd',{},'Present in the PanelBase kit'),
    element('dt',{},'Canonical ID'),element('dd',{},element('code',{},item.id)),
    element('dt',{},'Source module'),element('dd',{},element('code',{},item.source)),
    element('dt',{},'Control status'),element('dd',{},'Not individually registered for remote control'),
    element('dt',{},'Agent Guild / MCP'),element('dd',{},'Not connected')
   ]),
   ...(item.description?[element('p',{},item.description)]:[]),
   element('p',{},'Repository references (local development paths):'),
   element('ul',{},capabilityReferences([item.id]).map(ref=>element('li',{},element('code',{},ref.path))))
 );
 const target=document.querySelector('#capability-'+item.id);
 target?.setAttribute('aria-current','true');
}
function render(){
 const shown=filterCapabilities(entries,{query:search.value,layer:layer.value});
 count.value=shown.length+' / '+entries.length+' types';
 const fragment=document.createDocumentFragment();
 for(const item of shown){
  const node=element('button',{type:'button',id:'capability-'+item.id,className:'capability-item',
    'aria-current':item.id===selected?'true':undefined,onClick:()=>{showDetail(item);for(const other of results.children)other.removeAttribute('aria-current');node.setAttribute('aria-current','true');}},[
    element('span',{},item.name),element('small',{},item.group)
  ]);
  fragment.append(node);
 }
 results.replaceChildren(fragment);
 const match=shown.find(item=>item.id===selected)??shown[0]??null;
 showDetail(match);
}
search.addEventListener('input',render);
layer.addEventListener('change',render);
render();
document.documentElement.dataset.capabilityExplorerReady='true';
