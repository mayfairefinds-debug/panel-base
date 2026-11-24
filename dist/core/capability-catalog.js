import { CHECKLIST_LAYERS } from '../checklist.js';
import { EXTENSIONS } from '../extensions.js';

// Catalog entries describe reusable implementations, not live UI instances.
// Do not imply that a component can already be invoked through MCP.
export function capabilityCatalog() {
  const master=CHECKLIST_LAYERS.flatMap(layer=>layer.items.map(item=>({
    id:item.id,name:item.name,group:item.group,layer:layer.id,layerName:layer.label,
    source:item.source,origin:'master',availability:'component',remoteControl:'not_connected'
  })));
  const extensions=EXTENSIONS.map(item=>({
    id:'extension-'+item.id,name:item.name,group:item.kind,layer:'extensions',
    layerName:'Extensions',source:item.source,description:item.description,
    origin:'extension',availability:'component',remoteControl:'not_connected'
  }));
  return Object.freeze([...master,...extensions].map(item=>Object.freeze(item)));
}

// Explicit documentation links belong to the catalog owner. These are reference
// documents, not a claim that every item has a complete individual contract.
const COMMON_DOCS=Object.freeze(['AGENTS.md','docs/KIT-API.md','docs/LAYERED-KIT.md']);
const SOURCE_DOCS=Object.freeze({
  'charts/shell.js':['docs/FEATURE-CONTRACT.md'],
  'components/panels.js':['docs/COMPONENTS.md','docs/INFORMATION.md'],
  'components/workspace.js':['docs/COMPONENTS.md'],
  'core/connectors.js':['docs/CONNECTORS.md','docs/ATOM-CAPABILITIES.md'],
  'components/panel-groups.js':['docs/PANEL-GROUPS.md'],
  'platform/peripherals.js':['docs/PERIPHERALS.md'],
  'components/note-widget.js':['docs/NOTE-WIDGET.md'],
  'core/input-information.js':['docs/INPUT-INFORMATION.md']
});

// Resolve only existing IDs. No filesystem access or execution in the catalog.
// A trusted host must independently admit paths and limit reads.
export function capabilityReferences(ids) {
  if (!Array.isArray(ids)||ids.length>32||ids.some(id=>typeof id!=='string')) throw new TypeError('Invalid catalog selection');
  const entries=new Map(capabilityCatalog().map(item=>[item.id,item]));
  const files=new Map();
  function add(file,title){if(!files.has(file))files.set(file,{path:file,title});}
  for(const id of ids){
    const entry=entries.get(id);
    if(!entry)throw new Error('Unknown catalog ID: '+id);
    add('dist/'+entry.source,entry.name+' implementation');
    for(const doc of [...COMMON_DOCS,...(SOURCE_DOCS[entry.source]??[])])add(doc,doc);
  }
  return Object.freeze([...files.values()].map((file,i)=>Object.freeze({id:'catalog-ref-'+(i+1),...file})));
}

export function filterCapabilities(entries,{query='',layer='all'}={}){
  const term=query.trim().toLowerCase();
  return entries.filter(item=>(layer==='all'||item.layer===layer)&&
    (!term||[item.name,item.group,item.layerName,item.source,item.description??''].join(' ').toLowerCase().includes(term)));
}

// These are concrete, explicitly registered local test instances in Merchant.
// They are not the master list, nor an available remote service.
export const BRIDGE_EXAMPLES=Object.freeze([
  Object.freeze({kind:'native_field',name:'Native field',operations:['read_state','set_value'],
    example:'Paid each ($)',note:'Merchant grants read_state only. Write operations require separate host permission.'}),
  Object.freeze({kind:'panel',name:'Panel / flyout',operations:['read_state','open','close','dock'],
    example:'Item Viewer',note:'Merchant grants read_state, open, close. Dock is not permitted by the lab.'}),
  Object.freeze({kind:'inventory_summary',name:'Application-backed summary',operations:['read_state'],
    example:'Inventory count',note:'Merchant exposes count and loading phase only, not individual inventory records.'})
]);
