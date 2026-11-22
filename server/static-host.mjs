import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,relative,isAbsolute,extname} from 'node:path';

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json; charset=utf-8','.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8'};
/** A bounded static host with explicit host-supplied routes/assets. No application imports. */
export function createStaticHost({root,entry='index.html',allow=()=>false,handle=()=>false,headers=()=>({})}){
 return createServer(async(request,response)=>{
  try{
   const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
   if(pathname.includes('\0')){response.writeHead(400).end('Invalid path');return;}
   if(await handle(request,response,pathname))return;
   const asset=pathname==='/'||pathname==='/index.html'?`/${entry}`:pathname;
   if(!allow(asset)){response.writeHead(404).end('Not found');return;}
   if(!['GET','HEAD'].includes(request.method)){response.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
   const target=resolve(root,`.${asset}`),inside=relative(root,target);
   if(inside.startsWith('..')||isAbsolute(inside)){response.writeHead(403).end('Forbidden');return;}
   const content=await readFile(target);
   response.writeHead(200,{'Content-Type':types[extname(target)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers(asset)});
   response.end(request.method==='HEAD'?undefined:content);
  }catch(error){if(!response.headersSent)response.writeHead(error instanceof URIError?400:['ENOENT','EISDIR'].includes(error.code)?404:500);response.end('Unable to serve this file');}
 });
}
