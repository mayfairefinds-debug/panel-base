// Optional release QA: installed unzip, Python 3, Chrome; no application dependencies.
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {buildRelease} from './package-panel-base.mjs';

const directory=await mkdtemp(join(tmpdir(),'base-extracted-'));
const children=new Set();
async function run(command,args,env={}){
 const child=spawn(command,args,{env:{...process.env,...env},stdio:'inherit'});children.add(child);
 try{const [code]=await once(child,'exit');if(code!==0)throw Error(`${command} exited ${code}`);}finally{children.delete(child);}
}
async function stop(child){if(child.exitCode===null){child.kill('SIGTERM');await once(child,'exit');}children.delete(child);}
let server;
try{
 const receipt=await buildRelease();
 await run('unzip',['-q',receipt.archives.starter,'-d',directory]);
 const {verifyRelease}=await import(pathToFileURL(join(directory,'verify.mjs')).href);
 const manifest=await verifyRelease(directory);console.log(`Extracted ZIP verified: ${manifest.files.length} files.`);
 const {createPreview}=await import(pathToFileURL(join(directory,'serve.mjs')).href);
 for(const prefix of ['','/example']){
  server=createPreview({root:join(directory,'public'),prefix});server.listen(0,'127.0.0.1');await once(server,'listening');
  const base=`http://127.0.0.1:${server.address().port}${prefix}`;
  try{
   console.log(`Standalone Node preview ${prefix||'/'}: ${base}`);
   await run(process.execPath,['scripts/product-browser-check.mjs'],{BASE_URL:base});
   if(!prefix)await run(process.execPath,['scripts/merchant-browser-check.mjs'],{BASE_URL:base,BASE_CHECK_ONLY:'1',BASE_CHECK_SIZES:'1440x1000,390x844',BASE_CHECK_PATHS:'library-checks.html,atom-checks.html,verify.html,notes-checks.html,input-checks.html,panel-layout-checks.html,panel-tools-checks.html'});
  }finally{await new Promise(resolve=>server.close(resolve));server=null;}
 }
 // A second implementation, independent of the shipped Node preview and source host.
 const python=spawn('python3',['-u','-c','from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler\nfrom functools import partial\nimport sys\ns=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=sys.argv[1]))\nprint(s.server_port,flush=True)\ns.serve_forever()',join(directory,'public')],{stdio:['ignore','pipe','ignore']});children.add(python);
 const port=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Python static server did not start')),10000);python.once('error',error=>{clearTimeout(timer);reject(error);});python.stdout.once('data',bytes=>{clearTimeout(timer);resolve(Number(bytes.toString().trim()));});});
 try{
  const base=`http://127.0.0.1:${port}`;console.log(`Independent Python static server: ${base}`);
  await run(process.execPath,['scripts/product-browser-check.mjs'],{BASE_URL:base});
 }finally{await stop(python);}
 // QA intentionally changes only isolated browser state, not shipped bytes.
 await verifyRelease(directory);
 console.log(`Distribution browser verification passed: ${receipt.archives.website}`);
}finally{
 if(server)await new Promise(resolve=>server.close(resolve));
 for(const child of children)await stop(child);
 await rm(directory,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
