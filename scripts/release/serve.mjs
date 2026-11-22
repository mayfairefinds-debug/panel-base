import {createServer} from 'node:http';
import {readFile,lstat} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join,extname} from 'node:path';

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json; charset=utf-8','.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8'};
export function createPreview({root=fileURLToPath(new URL('./public/',import.meta.url)),prefix=''}={}){
 if(prefix&&!/^\/(?:[A-Za-z0-9_-]+\/?)+$/.test(prefix))throw Error('Use a simple absolute URL prefix, for example /example');
 const mount=prefix.replace(/\/$/,'');
 return createServer(async(request,response)=>{
  try{
   if(!['GET','HEAD'].includes(request.method)){response.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
   const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
   if(mount&&pathname===mount){response.writeHead(308,{Location:`${mount}/`}).end();return;}
   if(!pathname.startsWith(`${mount}/`)){response.writeHead(404).end('Not found');return;}
   let parts=pathname.slice(mount.length+1).split('/');
   if(parts.some(part=>part.startsWith('.')||part.includes('\\')||part.includes('\0'))){response.writeHead(404).end('Not found');return;}
   if(!parts.at(-1))parts[parts.length-1]='index.html';
   if(parts.some(part=>!part)){response.writeHead(404).end('Not found');return;}
   for(let n=1;n<=parts.length;n++){const stat=await lstat(join(root,...parts.slice(0,n)));if(stat.isSymbolicLink())throw Error('Unsupported path');}
   const path=join(root,...parts),stat=await lstat(path);
   if(!stat.isFile())throw Error('Unsupported path');
   const body=await readFile(path);
   response.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
   response.end(request.method==='HEAD'?undefined:body);
  }catch(error){response.writeHead(error instanceof URIError?400:404).end('Not found');}
 });
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const port=Number(process.env.PORT||4180),prefix=process.env.BASE_PREFIX||'';
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('PORT must be between 1 and 65535');
 createPreview({prefix}).listen(port,'127.0.0.1',()=>console.log(`Panel Base: http://127.0.0.1:${port}${prefix}/`));
}
