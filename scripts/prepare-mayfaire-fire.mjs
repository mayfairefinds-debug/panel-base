// Deterministic public-site package and deployment preparation; never publishes.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join,extname,dirname} from 'node:path';
import {filesUnder,sha256} from './release/verify.mjs';
import {zipFiles} from './release/zip.mjs';
import {verifyReferences} from './package-panel-base.mjs';
import {createCloudflareBundle} from './cloudflare-release.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const folders=new Set(['core','platform','atoms','display','charts','components','effects','presets','registry','tools']);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
export async function prepareMayfaire({outputRoot=join(root,'releases')}={}){
 const selected=new Map();
 for(const path of await filesUnder(join(root,'dist'))){
  if(!(folders.has(path.split('/')[0])||path.startsWith('mayfaire-fire/')||['mayfaire-fire.html','tokens.css','storefront-config.js'].includes(path)))continue;
  if(!/^[a-zA-Z0-9_./-]+\.(?:html|js|css|svg)$/.test(path)||path.split('/').some(part=>part.startsWith('.')))throw Error('Invalid public site asset');
  selected.set(path==='mayfaire-fire.html'?'index.html':path,await readFile(join(root,'dist',path)));
 }
 verifyReferences(selected);
 const files=[...selected].sort(([a],[b])=>a.localeCompare(b)).map(([path,bytes])=>({path,bytes:bytes.length,sha256:sha256(bytes)}));
 const contentHash=sha256(JSON.stringify({site:'Mayfaire Fire',files})),directory=join(outputRoot,`mayfaire-fire-${contentHash.slice(0,12)}`),manifest={site:'Mayfaire Fire',contentHash,files};
 for(const [path,bytes]of selected){const target=join(directory,'public',path);await mkdir(dirname(target),{recursive:true});await writeFile(target,bytes);}
 await writeFile(join(directory,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 const archive=directory+'-website.zip';await writeFile(archive,zipFiles(selected));
 // Read every staged byte back before making the deployment bundle.
 if(JSON.stringify(await filesUnder(join(directory,'public')))!==JSON.stringify(files.map(file=>file.path).sort()))throw Error('Unexpected staged public file');
 for(const file of files)if(sha256(await readFile(join(directory,'public',file.path)))!==file.sha256)throw Error('Staged file integrity mismatch');
 const config=JSON.parse(await readFile(join(root,'deployment/mayfaire-fire.json'),'utf8'));
 const receipt={contentHash,directory,archive,publicFiles:files.length};
 const publicFiles=Object.fromEntries([...selected].map(([path,bytes])=>['/'+path,{bytes:bytes.length,base64:bytes.toString('base64'),sha256:sha256(bytes),contentType:types[extname(path)]}]));
 const worker=await readFile(join(root,'deployment/panel-base-worker.mjs'),'utf8');
 const bundle=createCloudflareBundle({files:publicFiles,release:{product:'Mayfaire Fire',version:'0.1.0',contentHash,publicFiles:files.length},config,worker,receipt,markerPath:'/_mayfaire-release.json'});
 return bundle;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const bundle=await prepareMayfaire(),directory=join(root,'.local/cloudflare');await mkdir(directory,{recursive:true});
 const prepared=join(directory,'mayfaire-prepared.json');await writeFile(prepared,JSON.stringify(bundle));
 console.log(JSON.stringify({prepared,target:bundle.config.hostname,release:bundle.release,archive:bundle.receipt.archive,published:false},null,2));
}
