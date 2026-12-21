import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join,extname} from 'node:path';
import {buildRelease} from './package-panel-base.mjs';
import {verifyRelease,sha256} from './release/verify.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json; charset=utf-8','.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8'};
export async function prepareCloudflare({receipt,config}={}){
 receipt||=await buildRelease();
 config||=JSON.parse(await readFile(join(root,'deployment/panel-base.json'),'utf8'));
 if(process.env.CF_ACCOUNT_ID)config.accountId=process.env.CF_ACCOUNT_ID;if(process.env.CF_ZONE_ID)config.zoneId=process.env.CF_ZONE_ID;
 if(!/^[a-f0-9]{32}$/.test(config.accountId)||!/^[a-z0-9-]+$/.test(config.workerName))throw Error('Invalid deployment target');
 const manifest=await verifyRelease(receipt.directory),files={};
 for(const file of manifest.files.filter(file=>file.path.startsWith('public/'))){
  const path='/'+file.path.slice(7),bytes=await readFile(join(receipt.directory,file.path));
  files[path]={bytes:bytes.length,contentType:types[extname(path)]||'application/octet-stream',base64:bytes.toString('base64'),sha256:sha256(bytes)};
 }
 const release={product:'Panel Base',version:manifest.version,contentHash:manifest.contentHash,publicFiles:Object.keys(files).length};
 const worker=await readFile(join(root,'deployment/panel-base-worker.mjs'),'utf8');
 return createCloudflareBundle({files,release,config,worker,receipt});
}

/** Shared static-asset deployment format; callers own verified file selection. */
export function createCloudflareBundle({files,release,config,worker,receipt,markerPath='/_base-release.json'}){
 if(!/^[a-f0-9]{32}$/.test(config.accountId)||!/^[a-z0-9-]+$/.test(config.workerName))throw Error('Invalid deployment target');
 if(!/^\/[a-z_-]+\.json$/.test(markerPath)||files[markerPath])throw Error('Invalid release marker');
 const marker=Buffer.from(JSON.stringify(release)+'\n');
 files[markerPath]={bytes:marker.length,contentType:types['.json'],base64:marker.toString('base64'),sha256:sha256(marker)};
 const assets=Object.fromEntries(Object.entries(files).map(([path,file])=>{file.hash=sha256(file.base64+extname(path).slice(1)+file.contentType).slice(0,32);return[path,{hash:file.hash,size:file.bytes}];}));
 const metadata={main_module:'worker.mjs',compatibility_date:config.compatibilityDate,bindings:[{name:'ASSETS',type:'assets'}],assets:{config:{html_handling:'none',not_found_handling:'none',_headers:`/*\n  Cache-Control: no-cache\n  X-Content-Type-Options: nosniff\n  X-Panel-Base-Release: ${release.contentHash}\n`}},observability:{enabled:true,head_sampling_rate:0.1,logs:{enabled:true,invocation_logs:true},traces:{enabled:true,head_sampling_rate:0.1}}};
 return{config,receipt,release,manifest:assets,files,worker,metadata};
}

/** Token auth is supplied by the caller; never bundled into public files. */
export async function deployCloudflare(bundle,{request,fetchImpl=fetch}={}){
 if(typeof request!=='function')throw Error('An authenticated Cloudflare request adapter is required');
 const prefix=`/accounts/${bundle.config.accountId}/workers/scripts/${bundle.config.workerName}`;
 const session=(await request({method:'POST',path:prefix+'/assets-upload-session',body:{manifest:bundle.manifest}})).result;
 if(!session?.jwt||!Array.isArray(session.buckets))throw Error('Invalid Cloudflare asset session');
 const byHash=new Map(Object.values(bundle.files).map(file=>[file.hash,file]));
 let completion=session.buckets.length?null:session.jwt;
 for(const bucket of session.buckets){
  const form=new FormData();
  for(const hash of bucket){const file=byHash.get(hash);if(!file)throw Error('Cloudflare requested an unknown asset');form.append(hash,new Blob([file.base64],{type:file.contentType}),hash);}
  const response=await fetchImpl(`https://api.cloudflare.com/client/v4/accounts/${bundle.config.accountId}/workers/assets/upload?base64=true`,{method:'POST',headers:{Authorization:`Bearer ${session.jwt}`},body:form,signal:AbortSignal.timeout(45000)});
  const result=await response.json();
  if(!response.ok||result.success===false)throw Error(`Cloudflare asset upload failed (${response.status})`);
  completion=result.result?.jwt||result.jwt||completion;
 }
 if(!completion)throw Error('Cloudflare did not confirm the complete asset set');
 const form=new FormData();
 form.append('metadata',new Blob([JSON.stringify({...bundle.metadata,assets:{...bundle.metadata.assets,jwt:completion}})],{type:'application/json'}));
 form.append('worker.mjs',new Blob([bundle.worker],{type:'application/javascript+module'}),'worker.mjs');
 const result=await request({method:'PUT',path:prefix,body:form});
 if(result.success===false)throw Error('Cloudflare rejected the Worker deployment');
 return{...bundle.release,workerName:bundle.config.workerName,script:result.result};
}

async function tokenRequest(options){
 const token=process.env.CLOUDFLARE_API_TOKEN;
 if(!token)throw Error('CLOUDFLARE_API_TOKEN is required for terminal publishing; connected Cloudflare tools can publish the prepared bundle without a local token');
 const form=options.body instanceof FormData,headers={Authorization:`Bearer ${token}`};
 if(options.body&&!form)headers['Content-Type']='application/json';
 const response=await fetch('https://api.cloudflare.com/client/v4'+options.path,{method:options.method,headers,body:options.body?(form?options.body:JSON.stringify(options.body)):undefined});
 const result=await response.json();
 if(!response.ok||result.success===false)throw Error(`Cloudflare request failed: ${options.method} ${options.path} (${response.status})`);
 return result;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  const bundle=await prepareCloudflare();
  const directory=join(root,'.local/cloudflare');await mkdir(directory,{recursive:true});
  const path=join(directory,'prepared.json');await writeFile(path,JSON.stringify(bundle));
  if(process.argv.includes('--publish')){
   const result=await deployCloudflare(bundle,{request:tokenRequest});
   await writeFile(join(directory,'published.json'),JSON.stringify(result,null,2)+'\n');
   console.log(JSON.stringify(result,null,2));
  }else if(process.argv.includes('--print-manifest'))console.log(JSON.stringify({config:bundle.config,manifest:bundle.manifest,release:bundle.release}));
  else if(process.argv.includes('--print-batch')){
   const start=Number(process.argv[process.argv.indexOf('--print-batch')+1]);if(!Number.isInteger(start)||start<0)throw Error('Invalid file offset');
   console.log(JSON.stringify(Object.entries(bundle.files).slice(start,start+8)));
  }else console.log(JSON.stringify({prepared:path,release:bundle.release,target:bundle.config.hostname},null,2));
 }catch(error){console.error(error.message);process.exitCode=1;}
}
