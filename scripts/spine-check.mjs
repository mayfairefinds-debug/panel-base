import { readFile, access } from 'node:fs/promises';
import { dirname, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const columns = line => line.trim().slice(1,-1).split('|').map(v=>v.trim());
export async function validateSpine(source, {rootDir=root, exists=async p=>{try{await access(p);return true;}catch{return false;}}}={}) {
  const errors=[];
  const section = title => source.split('\n').slice(source.split('\n').findIndex(l=>l===`## ${title}`)+1).join('\n').split(/\n## /)[0];
  const ids=new Set();
  for(const title of ['Resume','Work index','Branch ledger','Term routing','Maintenance']) if(!source.split('\n').includes('## '+title)) errors.push('Missing section: '+title);
  const work=section('Work index').split('\n').filter(l=>l.startsWith('|')).slice(2);
  if(!work.length) errors.push('Empty work index');
  for(const line of work){
    const [id,name,state,owner,gate,...extra]=columns(line);
    if(!/^[A-Z][A-Z0-9-]*$/.test(id)||ids.has(id)) errors.push('Invalid or duplicate work ID: '+id);
    ids.add(id);
    if(extra.length||!name||!state||!owner||!gate||!owner.includes('](')) errors.push('Incomplete work entry: '+id);
    if(!/^(idea|planned|active|candidate|verified|integrated|mixed|deferred|independent|existing|proposed|PB-EM)/i.test(state||'')) errors.push('Unknown work state: '+id);
    if(/^(verified|integrated)\b/i.test(state||'') && !/\b[0-9a-f]{7,40}\b/i.test(line)) errors.push('Accepted claim lacks revision reference: '+id);
  }
  const ledger=section('Branch ledger').split('\n').filter(l=>l.startsWith('|')).slice(2);
  if(!ledger.length) errors.push('Empty branch ledger');
  const tracks=new Set();
  for(const line of ledger){const [track,branch,revision,state,...extra]=columns(line);if(extra.length||!track||tracks.has(track)||!branch||!(/^[0-9a-f]{40}$/.test(revision||''))||!state) errors.push('Invalid branch ledger entry: '+track);tracks.add(track);}
  const terms=section('Term routing').split('\n').filter(l=>l.startsWith('|')).slice(2);
  if(!terms.length) errors.push('Empty term routing');
  const aliases=new Set();
  for(const line of terms){const [term,owner,src,...extra]=columns(line);if(extra.length||!term||!owner?.includes('](')||!src) errors.push('Incomplete term route: '+term);for(const alias of (term||'').split(',').map(x=>x.trim().toLowerCase())){if(aliases.has(alias)) errors.push('Duplicate term alias: '+alias);aliases.add(alias);}}
  for(const match of source.matchAll(/\]\(([^)]+)\)/g)){
    const href=match[1];if(/^(https?:|#)/.test(href))continue;
    const path=resolve(rootDir,'docs',href.split('#')[0]);
    const rel=relative(rootDir,path);
    if(rel.startsWith('..')||isAbsolute(rel)||!(await exists(path)))errors.push('Invalid local link: '+href);
  }
  return errors;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const errors=await validateSpine(await readFile(resolve(root,'docs/SPINE.md'),'utf8'));
 if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}else console.log('Spine structure, work IDs, branch revisions, term aliases and local links passed.');
}
