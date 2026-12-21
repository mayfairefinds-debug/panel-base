import {connectorData,connectorDefinition} from './connectors.js';

const FEATURE_ID=/^[a-z][a-z0-9_-]{0,63}(?:\.[a-z][a-z0-9_-]{0,63}){1,3}$/;
const VERSION=/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/;
const PERMISSIONS=new Set(['camera','microphone','clipboard-read','clipboard-write','network','storage']);
const PLACEMENTS=new Set(['floating','bar','left','right','top','bottom']);
function record(value,fields){
 if(!value||Array.isArray(value)||typeof value!=='object'||Object.keys(value).some(key=>!fields.includes(key)))throw new TypeError('Invalid feature manifest fields');
}
function text(value,max=160){if(typeof value!=='string'||!value.trim()||value.length>max)throw new TypeError('Invalid feature text');return value;}
function size(value){if(!Number.isInteger(value)||value<160||value>2400)throw new TypeError('Invalid feature panel size');return value;}

/** Portable metadata; entry is descriptive and is NEVER loaded from this manifest. */
export function featureManifest(raw){
 const value=connectorData(raw,{maxBytes:100000});
 record(value,['id','version','title','description','entry','permissions','view','operations']);
 if(typeof value.id!=='string'||!FEATURE_ID.test(value.id))throw new TypeError('Feature IDs must be namespaced');
 if(typeof value.version!=='string'||!VERSION.test(value.version))throw new TypeError('Feature version must be major.minor.patch');
 text(value.title);
 if(value.description!==undefined)text(value.description,2000);
 if(typeof value.entry!=='string'||!/^\.\/[a-zA-Z0-9/_-]+\.js$/.test(value.entry)||value.entry.includes('..'))
  throw new TypeError('Entry must be a relative module path');
 if(!Array.isArray(value.permissions)||value.permissions.length>PERMISSIONS.size||
   value.permissions.some(p=>!PERMISSIONS.has(p))||new Set(value.permissions).size!==value.permissions.length)
  throw new TypeError('Invalid or duplicate feature permissions');
 record(value.view,['preferred','minimumWidth','minimumHeight']);
 if(!PLACEMENTS.has(value.view.preferred))throw new TypeError('Invalid feature placement');
 const minimumWidth=size(value.view.minimumWidth),minimumHeight=size(value.view.minimumHeight);
 // All operations use the existing PanelBase connector descriptor contract.
 const definition=connectorDefinition({id:'feature',title:value.title,operations:value.operations});
 return Object.freeze({
  ...value,
  permissions:Object.freeze([...value.permissions]),
  view:Object.freeze({preferred:value.view.preferred,minimumWidth,minimumHeight}),
  operations:definition.operations
 });
}
