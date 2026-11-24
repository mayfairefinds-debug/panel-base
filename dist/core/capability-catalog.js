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
