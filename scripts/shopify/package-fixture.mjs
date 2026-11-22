import {mkdtemp,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
import {buildShopifyTheme} from '../build-shopify-theme.mjs';import {fixturePreview} from './fixture-preview.mjs';
export async function packagedFixture(options={}){
 const receipt=await buildShopifyTheme(),root=await mkdtemp(join(tmpdir(),'panel-installed-theme-'));let preview;
 try{
  const entries=execFileSync('unzip',['-Z1',receipt.archive],{encoding:'utf8'}).trim().split('\n');
  assert.deepEqual(entries.sort(),receipt.files.map(f=>f.path).sort(),'Archive has the reviewed standalone file tree');
  execFileSync('unzip',['-q',receipt.archive,'-d',root]);
  const files=new Map();for(const file of receipt.files){const bytes=await readFile(join(root,file.path));assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256,'Extracted file integrity: '+file.path);files.set(file.path,bytes);}
  preview=await fixturePreview({...options,files});
  return {...preview,receipt,dispose:async()=>{await preview.dispose();await rm(root,{recursive:true,force:true});}};
 }catch(error){await preview?.dispose();await rm(root,{recursive:true,force:true});throw error;}
}
