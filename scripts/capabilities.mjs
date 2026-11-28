// Local read-only developer interface. No provider access, installation or execution.
import {pathToFileURL} from 'node:url';
import {resolveCapabilities,capabilityReferences,capabilityCatalog} from '../dist/capability-catalog.js';
import {INSTALLABLE} from '../dist/embed/manifest.js';

const help='Usage: node scripts/capabilities.mjs search "query" [--host embed] [--layer LAYER] [--limit 1..32]\n       node scripts/capabilities.mjs inspect ID [--host embed]\n       node scripts/capabilities.mjs refs ID [ID ...]\n       node scripts/capabilities.mjs --help';
export function capabilitiesCommand(args){
 if(args.length===1&&args[0]==='--help')return {help};
 const [command,...rest]=args;
 if(command==='refs'){
  if(!rest.length||rest.some(x=>x.startsWith('--')))throw Error(help);
  return {references:capabilityReferences(rest)};
 }
 if(!['search','inspect'].includes(command)||!rest[0]||rest[0].startsWith('--'))throw Error(help);
 const [query,...flags]=rest,options={},seen=new Set();
 for(let i=0;i<flags.length;i+=2){
  const flag=flags[i],value=flags[i+1];
  if(!value||seen.has(flag))throw Error('Missing or repeated option: '+flag);
  seen.add(flag);
  if(flag==='--host'&&value==='embed')options.installable=INSTALLABLE;
  else if(command==='search'&&flag==='--layer'&&['all',...new Set(capabilityCatalog().map(x=>x.layer))].includes(value))options.layer=value;
  else if(command==='search'&&flag==='--limit'&&/^(?:[1-9]|[12][0-9]|3[012])$/.test(value))options.limit=Number(value);
  else throw Error('Unsupported option: '+flag+' '+value);
 }
 if(command==='inspect'){
  const item=capabilityCatalog().find(x=>x.id===query);
  if(!item)throw Error('Unknown canonical capability ID: '+query);
  return resolveCapabilities(item.id,{...options,limit:1});
 }
 return resolveCapabilities(query,options);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const result=capabilitiesCommand(process.argv.slice(2));
  console.log(result.help??JSON.stringify(result,null,2));
 }catch(error){console.error(error.message);process.exitCode=1;}
}
