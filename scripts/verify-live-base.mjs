import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
import {sha256} from './release/verify.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
export async function verifyLive(bundle,{origin=`https://${bundle.config.hostname}`,fetchImpl=fetch}={}){
 const markerResponse=await fetchImpl(`${origin}/_base-release.json`,{cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(markerResponse.status!==200)throw Error(`Live release marker returned ${markerResponse.status}`);
 const marker=await markerResponse.json();
 if(marker.contentHash!==bundle.release.contentHash)throw Error(`Live release differs from prepared local release: ${marker.contentHash}`);
 const files=Object.entries(bundle.files);let next=0;
 await Promise.all(Array.from({length:6},async()=>{
  while(next<files.length){
   const [path,file]=files[next++],response=await fetchImpl(origin+path,{cache:'no-store',signal:AbortSignal.timeout(20000)});
   if(response.status!==200)throw Error(`${path}: HTTP ${response.status}`);
   const bytes=new Uint8Array(await response.arrayBuffer());
   if(sha256(bytes)!==file.sha256)throw Error(`${path}: live bytes differ from local release`);
   if(!response.headers.get('content-type')?.startsWith(file.contentType.split(';')[0]))throw Error(`${path}: incorrect MIME type`);
   if(response.headers.get('cache-control')!=='no-cache')throw Error(`${path}: missing revalidation policy`);
   if(response.headers.get('x-panel-base-release')!==marker.contentHash)throw Error(`${path}: wrong release header`);
  }
 }));
 const index=await fetchImpl(origin+'/',{cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(index.status!==200||sha256(new Uint8Array(await index.arrayBuffer()))!==bundle.files['/index.html'].sha256)throw Error('Live root does not serve the prepared index');
 for(const path of ['/merchant.html','/merchant/config.js','/.local/merchant-session.key','/api/merchant/auth/session','/not-a-real-module.js']){
  const response=await fetchImpl(origin+path,{signal:AbortSignal.timeout(20000)});if(response.status!==404)throw Error(`${path}: expected real 404`);
 }
 return{origin,...marker,verifiedFiles:files.length,checkedAt:new Date().toISOString()};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  const bundle=JSON.parse(await readFile(join(root,'.local/cloudflare/prepared.json'),'utf8'));
  const result=await verifyLive(bundle);
  await mkdir(join(root,'.local/cloudflare'),{recursive:true});
  await writeFile(join(root,'.local/cloudflare/live-verification.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result,null,2));
 }catch(error){console.error(error.message);process.exitCode=1;}
}
