import { CHECKLIST_LAYERS } from './checklist.js';
import { EXTENSIONS } from './extensions.js';

// Search vocabulary only: aliases refer to canonical IDs and grant no capability.
const ALIASES=Object.freeze({
  "workspace-panels-3": [
    "panel",
    "flyout",
    "slide out",
    "drag panel"
  ],
  "extension-panel-owned-flyouts": [
    "nested flyout",
    "flyout inside flyout",
    "child panel",
    "panel owner"
  ],
  "extension-collection-builder": [
    "deck builder",
    "deck building",
    "build a list",
    "quantity draft",
    "ordered collection"
  ],
  "extension-collection-completion": [
    "collection tracker",
    "set completion",
    "missing cards",
    "collection progress"
  ],
  "extension-list-matching": [
    "match list",
    "card list import",
    "quantity matching",
    "exact identity"
  ],
  "extension-record-comparison": [
    "compare cards",
    "compare items",
    "item comparison",
    "side by side records"
  ],
  "extension-image-inspector": [
    "image comparison",
    "compare photos",
    "zoom image",
    "side by side images"
  ],
  "extension-reference-comparison": [
    "price comparison",
    "market value comparison",
    "compare reference"
  ],
  "extension-related-records": [
    "related cards",
    "similar items",
    "supplied recommendations",
    "related items"
  ],
  "extension-public-item-sharing": [
    "share product",
    "share item",
    "copy product link"
  ],
  "extension-item-collection": [
    "inventory table",
    "item grid",
    "card grid",
    "collection browser"
  ],
  "extension-collection-query": [
    "filter items",
    "search records",
    "sort records"
  ],
  "extension-collection-search": [
    "tag search",
    "search filters"
  ],
  "extension-input-information": [
    "field context",
    "field notes",
    "hover information"
  ],
  "extension-service-connectors": [
    "provider operations",
    "service adapter",
    "connector"
  ],
  "extension-note-board": [
    "connected notes",
    "note graph"
  ],
  "extension-panel-groups": [
    "group panels",
    "tabbed panels"
  ]
});
const aliasesFor=id=>Object.freeze([...(Object.hasOwn(ALIASES,id)?ALIASES[id]:[])]);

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
  return Object.freeze([...master,...extensions].map(item=>Object.freeze({...item,aliases:aliasesFor(item.id)})));
}

// Explicit documentation links belong to the catalog owner. These are reference
// documents, not a claim that every item has a complete individual contract.
const COMMON_DOCS=Object.freeze(['AGENTS.md','docs/KIT-API.md','docs/LAYERED-KIT.md']);
const SOURCE_DOCS=Object.freeze({
  "components/collection-builder.js":["docs/COLLECTION-BUILDER.md"],
  "core/collection-completion.js":["docs/COLLECTION-COMPLETION.md","docs/RECORD-DETAILS.md","docs/UNIVERSAL-EMBED.md"],
  "core/list-matching.js":["docs/LIST-MATCHING.md"],
  "components/record-comparison.js":["docs/RECORD-COMPARISON.md"],
  "components/image-inspector.js":["docs/IMAGE-INSPECTION.md"],
  "core/reference-comparison.js":["docs/RECORD-DETAILS.md"],
  "components/related-records.js":["docs/RELATED-RECORDS.md"],
  "components/public-share.js":["docs/PUBLIC-SHARING.md"],
  "components/panel-ownership.js":["docs/PANEL-OWNERSHIP.md"],
  "components/item-collection.js":["docs/COMPONENTS.md"],
  "components/panels.js":["docs/COMPONENTS.md","docs/INFORMATION.md","docs/PANELS-FLYOUTS.md"],
  "core/record-details.js":["docs/RECORD-DETAILS.md"],
  'components/workspace.js':['docs/COMPONENTS.md','docs/PANEL-OWNERSHIP.md'],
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

const normalize=value=>String(value??'').toLowerCase().trim().replace(/[^a-z0-9]+/g,' ').trim();
function searchScore(item,query){
  const term=query.trim().toLowerCase(),normalized=normalize(query);
  if(!term)return 1;
  if(item.id.toLowerCase()===term)return 100;
  if(!normalized)return 0;
  const names=[item.name,...(item.aliases??[])].map(normalize);
  if(names.includes(normalized))return 90;
  if(names.some(name=>name.includes(normalized)))return 70;
  const fields=[item.id,item.name,item.group,item.layerName,item.source,item.description??'',...(item.aliases??[])];
  if(fields.join(' ').toLowerCase().includes(term))return 60;
  const words=normalize(fields.join(' ')).split(' ');
  if(normalized.split(' ').every(word=>words.some(candidate=>candidate===word)))return 40;
  return 0;
}
export function filterCapabilities(entries,{query='',layer='all'}={}){
  if(typeof query!=='string')throw new TypeError('Query must be text');
  return entries.filter(item=>layer==='all'||item.layer===layer)
    .map((item,index)=>({item,index,score:searchScore(item,query)}))
    .filter(match=>match.score>0)
    .sort((a,b)=>b.score-a.score||a.index-b.index).map(match=>match.item);
}
// Discovery reports evidence, never an inferred implementation gap or authorization.
// installable is supplied by a host from its own policy (e.g. embed INSTALLABLE).
export function resolveCapabilities(query,{layer='all',installable,limit=10}={}){
  if(typeof query!=='string'||!query.trim()||query.length>512||!Number.isInteger(limit)||limit<1||limit>32)throw new TypeError('Invalid discovery request');
  if(installable!==undefined&&(!Array.isArray(installable)||installable.some(x=>!x||typeof x.catalogId!=='string'||typeof x.type!=='string')))throw new TypeError('Invalid host admission projection');
  const entries=filterCapabilities(capabilityCatalog(),{query,layer});
  const exact=entries.find(item=>item.id.toLowerCase()===query.trim().toLowerCase());
  const strongest=entries.length?searchScore(entries[0],query):0;
  const tied=entries.filter(item=>searchScore(item,query)===strongest).length;
  const status=exact?'exact_id':!entries.length?'no_match':tied>1?'ambiguous':'candidates';
  return Object.freeze({status,total:entries.length,results:Object.freeze(entries.slice(0,limit).map(item=>Object.freeze({
    ...item,score:searchScore(item,query),
    hostAdmission:installable===undefined?'not_evaluated':installable.some(x=>x.catalogId===item.id)?'listed':'not_listed',
    installTypes:Object.freeze((installable??[]).filter(x=>x.catalogId===item.id).map(x=>x.type)),
    references:capabilityReferences([item.id])
  })))});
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
