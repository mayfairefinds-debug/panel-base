import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm,symlink,unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {spawnSync} from 'node:child_process';
import {buildRelease,collectPayload,verifyReferences} from '../scripts/package-panel-base.mjs';
import {verifyRelease} from '../scripts/release/verify.mjs';
import {createPreview} from '../scripts/release/serve.mjs';
import {zipFiles} from '../scripts/release/zip.mjs';

test('standalone releases preserve original Base files, exclude private/Merchant files and repeat exactly',async()=>{
 const root=await mkdtemp(join(tmpdir(),'base-release-'));
 try{
  const first=await buildRelease({outputRoot:root}),second=await buildRelease({outputRoot:root});
  assert.deepEqual(first,second);assert(first.publicFiles>100);
  const manifest=await verifyRelease(first.directory);
  assert.equal(manifest.baselineEntries,194);
  for(const file of manifest.files){
   assert(!/(?:^|\/)(?:merchant(?:[/-]|\.)|browser-proof|supabase|\.local|server|\.env|node_modules)/.test(file.path),file.path);
   if(file.path.startsWith('public/'))assert.deepEqual(await readFile(join(first.directory,file.path)),await readFile(new URL('../dist/'+file.path.slice(7),import.meta.url)));
  }
  assert(manifest.files.some(file=>file.path==='public/library.html'));
  assert(manifest.files.some(file=>file.path==='public/notes.html'));
  assert(manifest.files.some(file=>file.path==='site-seo.mjs'));assert(manifest.files.some(file=>file.path==='seo-suggest.mjs'));
  assert.equal(JSON.parse(await readFile(join(first.directory,'seo.config.json'),'utf8')).siteUrl,'');
  const archive=await readFile(first.archives.website);
  assert.equal(archive.readUInt32LE(0),0x04034b50);assert.equal(archive.readUInt32LE(archive.length-22),0x06054b50);
  const unzip=spawnSync('unzip',['-t',first.archives.website],{encoding:'utf8'});
  if(!unzip.error)assert.equal(unzip.status,0,unzip.stdout+unzip.stderr);
  const extracted=join(root,'extracted');
  const extraction=spawnSync('unzip',['-q',first.archives.starter,'-d',extracted],{encoding:'utf8'});
  if(!extraction.error){assert.equal(extraction.status,0,extraction.stderr);assert.deepEqual(await verifyRelease(extracted),manifest);}
  const path=join(first.directory,'public/index.html'),original=await readFile(path);
  await writeFile(path,Buffer.alloc(original.length,32));
  await assert.rejects(verifyRelease(first.directory),/integrity mismatch/);
  await assert.rejects(buildRelease({outputRoot:root}),/integrity mismatch/);
  await writeFile(path,original);
  await writeFile(join(first.directory,'unlisted.txt'),'not in manifest');
  await assert.rejects(verifyRelease(first.directory),/unexpected files/);
  await unlink(join(first.directory,'unlisted.txt'));
  await unlink(path);await assert.rejects(verifyRelease(first.directory),/missing or unexpected/);await writeFile(path,original);
  if(process.platform!=='win32'){
   await symlink(path,join(first.directory,'public/linked.html'));
   await assert.rejects(verifyRelease(first.directory),/Symlink/);await unlink(join(first.directory,'public/linked.html'));
  }
  await verifyRelease(first.directory);
 }finally{await rm(root,{recursive:true,force:true});}
});

test('export selection ignores decoy private trees and rejects selected symlinks or unresolved imports',async()=>{
 const root=await mkdtemp(join(tmpdir(),'base-release-source-'));
 try{
  const {publicFiles}=await collectPayload();
  for(const [path,bytes]of publicFiles){await mkdir(join(root,'dist',path.substring(0,path.lastIndexOf('/')+1)),{recursive:true});await writeFile(join(root,'dist',path),bytes);}
  await writeFile(join(root,'package.json'),' {"version":"0.7.0"} ');
  await writeFile(join(root,'seo.config.json'),await readFile(new URL('../seo.config.json',import.meta.url)));
  for(const path of ['.env','.local/session.key','dist/merchant/config.js','dist/merchant.html','server/private.mjs']){
   await mkdir(join(root,path.substring(0,path.lastIndexOf('/')+1)),{recursive:true});await writeFile(join(root,path),'SECRET_DECOY_DO_NOT_SHIP');
  }
  const selected=await collectPayload({sourceRoot:root});
  assert([...selected.payload.values()].every(bytes=>!bytes.includes('SECRET_DECOY_DO_NOT_SHIP')));
  await writeFile(join(root,'dist/robots.txt'),'User-agent: *\nAllow: /\n');await writeFile(join(root,'dist/sitemap.xml'),'<urlset/>');
  const crawlers=await collectPayload({sourceRoot:root});assert(crawlers.publicFiles.has('robots.txt'));assert(crawlers.publicFiles.has('sitemap.xml'));
  if(process.platform!=='win32'){
   await symlink(join(root,'.env'),join(root,'dist/core/secret.js'));
   await assert.rejects(collectPayload({sourceRoot:root}),/Symlink/);await unlink(join(root,'dist/core/secret.js'));
  }
  await writeFile(join(root,'dist/core/unexpected.env'),'SECRET_DECOY_DO_NOT_SHIP');
  await assert.rejects(collectPayload({sourceRoot:root}),/Unexpected public file/);await unlink(join(root,'dist/core/unexpected.env'));
  await writeFile(join(root,'dist/app.js'),"import './merchant/config.js';");
  await assert.rejects(collectPayload({sourceRoot:root}),/Missing packaged dependency/);
 }finally{await rm(root,{recursive:true,force:true});}
 assert.throws(()=>verifyReferences(new Map([['app.js',Buffer.from("import '../outside.js'")]])),/Missing packaged dependency/);
 assert.throws(()=>verifyReferences(new Map([['index.html',Buffer.from('<script src="/app.js"></script>')]])),/Nonportable absolute/);
 assert.deepEqual(zipFiles(new Map([['index.html','hello']])),zipFiles(new Map([['index.html','hello']])));
 assert.throws(()=>zipFiles(new Map([['../escape','no']])),/Invalid ZIP entry/);
});

test('standalone preview serves only the public package at root or subdirectory with real 404s',async()=>{
 const root=await mkdtemp(join(tmpdir(),'base-release-http-'));
 try{
  const {directory}=await buildRelease({outputRoot:root});
  for(const prefix of ['','/my-site']){
   const server=createPreview({root:join(directory,'public'),prefix});server.listen(0,'127.0.0.1');await once(server,'listening');
   const origin=`http://127.0.0.1:${server.address().port}`,base=origin+prefix;
   try{
    for(const path of ['/','/library.html','/notes.html','/components/workspace.js'])assert.equal((await fetch(base+path)).status,200,path);
    assert((await fetch(base+'/app.js')).headers.get('content-type').includes('javascript'));
    for(const path of ['/merchant.html','/merchant/config.js','/api/merchant/auth/session','/api/local-recognition','/../manifest.json','/%2e%2e%2fmanifest.json','/not-found.js'])assert.equal((await fetch(base+path)).status,404,path);
    assert.equal((await fetch(base+'/',{method:'POST'})).status,405);
    assert.equal(await(await fetch(base+'/app.js',{method:'HEAD'})).text(),'');
    if(prefix){assert.equal((await fetch(origin+'/',{redirect:'manual'})).status,404);assert.equal((await fetch(base,{redirect:'manual'})).status,308);}
    if(process.platform!=='win32'){
     const link=join(directory,'public','escape.html');await symlink(join(directory,'manifest.json'),link);
     assert.equal((await fetch(base+'/escape.html')).status,404);await unlink(link);
    }
   }finally{await new Promise(resolve=>server.close(resolve));}
  }
 }finally{await rm(root,{recursive:true,force:true});}
});
