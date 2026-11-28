// Development-only architecture guard; no shipped runtime or second registry.
import {readFile,readdir,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {capabilityCatalog} from '../dist/capability-catalog.js';
import {CHECKLIST} from '../dist/checklist.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const pattern=new RegExp("^(?:dist/.*\\.html|dist/[^/]+\\.js|dist/embed/[^/]+\\.js|apps/[^/]+/serve\\.mjs|serve\\.mjs|deployment/.*\\.(?:html|mjs)|supabase/functions/[^/]+/index\\.ts|themes/[^/]+/(?:layout|templates)/.*\\.(?:liquid|json)|themes/[^/]+/assets/.*\\.js|scripts/(?:start-programs|shopify/fixture-preview)\\.mjs)$");
export const entryCandidate=path=>pattern.test(path);
export function entryChanges(paths,baseline){
 const allowed=new Set(baseline),actual=new Set(paths.filter(entryCandidate));
 return {added:[...actual].filter(p=>!allowed.has(p)).sort(),removed:[...allowed].filter(p=>!actual.has(p)).sort()};
}
export function baselineExpansion(previous,next){
 const old=new Set(previous);
 return [...new Set(next)].filter(p=>!old.has(p)).sort();
}
// Names are identity anchors for the original catalog, not a second runtime registry.
export function identityIssues(entries,identities){
 const byId=new Map(entries.map(e=>[e.id,e.name]));
 return identities.flatMap(e=>!byId.has(e.id)?['Missing frozen capability: '+e.id]:byId.get(e.id)!==e.name?['Changed capability identity: '+e.id]:[]);
}
export function policyChanges(previous,next){
 const issues=baselineExpansion(previous.paths,next.paths).map(p=>'Expanded entry baseline: '+p);
 if(previous.version!==next.version||previous.sourceCommit!==next.sourceCommit)issues.push('Baseline provenance changed');
 const old=new Map(previous.identities.map(e=>[e.id,e.name]));
 const fresh=new Map(next.identities.map(e=>[e.id,e.name]));
 for(const [id,name] of old)if(fresh.get(id)!==name)issues.push('Frozen identity changed: '+id);
 for(const id of fresh.keys())if(!old.has(id))issues.push('Frozen identity added: '+id);
 return issues;
}
export function catalogIssues(entries,paths,baselineIds){
 const ids=new Set(),files=new Set(paths),issues=[];
 for(const entry of entries){
  if(typeof entry.id!=='string'||!entry.id||ids.has(entry.id))issues.push('Invalid or duplicate capability ID: '+entry.id);
  ids.add(entry.id);
  if(typeof entry.source!=='string'||!/^([a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:js|css)$/.test(entry.source)||!files.has('dist/'+entry.source))issues.push('Missing or invalid capability source: '+entry.id+' → '+entry.source);
 }
 for(const id of baselineIds)if(!ids.has(id))issues.push('Missing baseline capability: '+id);
 return issues;
}
async function scan(dir,prefix=''){
 const files=[];
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const path=prefix+entry.name;
  if(entry.isSymbolicLink()){files.push(path);continue;}
  if(entry.isDirectory())files.push(...await scan(join(dir,entry.name),path+'/'));
  else if(entry.isFile())files.push(path);
 }
 return files;
}
export async function inspectArchitecture({sourceRoot=root,baseline}={}){
 const policy=baseline??JSON.parse(await readFile(join(sourceRoot,'tests/architecture-baseline.json'),'utf8'));
 if(policy.version!==1||!Array.isArray(policy.paths)||new Set(policy.paths).size!==policy.paths.length||policy.paths.some(p=>typeof p!=='string'||!entryCandidate(p)))throw Error('Invalid architecture baseline');
 if(!Array.isArray(policy.identities)||policy.identities.length<194||new Set(policy.identities.map(e=>e.id)).size!==policy.identities.length||policy.identities.some(e=>typeof e.id!=='string'||typeof e.name!=='string'))throw Error('Invalid frozen identities');
 const paths=[];
 for(const entry of await readdir(sourceRoot,{withFileTypes:true}))if(entry.name==='serve.mjs')paths.push(entry.name);
 for(const dir of ['dist','apps','deployment','supabase/functions','themes','scripts'])paths.push(...await scan(join(sourceRoot,dir),dir+'/'));
 const changes=entryChanges(paths,policy.paths),entries=capabilityCatalog(),issues=[...catalogIssues(entries,paths,CHECKLIST.map(x=>x.id)),...identityIssues(entries,policy.identities)];
 for(const path of paths.filter(entryCandidate))if(!(await lstat(join(sourceRoot,path))).isFile())issues.push('Nonregular entry candidate: '+path);
 for(const entry of entries)if(typeof entry.source==='string'&&paths.includes('dist/'+entry.source)&&!(await lstat(join(sourceRoot,'dist',entry.source))).isFile())issues.push('Nonregular capability source: '+entry.id);
 return {...changes,issues};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const result=await inspectArchitecture();
 console.log(JSON.stringify(result,null,2));
 if(result.added.length||result.removed.length||result.issues.length)process.exitCode=1;
}
