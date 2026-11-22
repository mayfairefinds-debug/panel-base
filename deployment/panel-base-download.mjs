// Shared download URL delivered by the shop. This endpoint does not verify orders.
export const DOWNLOAD_PATH='/downloads/panel-base-starter.zip';
const responseHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive'};
const unavailable=()=>new Response('Download temporarily unavailable. Please try again.',{status:503,headers:responseHeaders});
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(url.hostname!=='panel-base.site'||url.pathname!==DOWNLOAD_PATH)return new Response('Not found',{status:404,headers:responseHeaders});
  if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{...responseHeaders,Allow:'GET, HEAD'}});
  try{
   const pointer=await env.RELEASES.get('latest.json');
   if(!pointer||pointer.size>8192)return unavailable();
   const release=await pointer.json();
   if(release.product!=='Panel Base'||!/^\d+\.\d+\.\d+$/.test(release.version)||!/^[a-f0-9]{64}$/.test(release.contentHash)||!Array.isArray(release.archives))return unavailable();
   const matches=release.archives.filter(item=>item.kind==='starter');
   if(matches.length!==1)return unavailable();
   const archive=matches[0],key=`releases/${release.contentHash}/panel-base-starter.zip`;
   if(archive.key!==key||!Number.isSafeInteger(archive.bytes)||archive.bytes<1||!/^[a-f0-9]{64}$/.test(archive.sha256))return unavailable();
   const file=await env.RELEASES[request.method==='HEAD'?'head':'get'](key);
   if(!file||file.size!==archive.bytes)return unavailable();
   const headers=new Headers({...responseHeaders,'Content-Type':'application/zip','Content-Disposition':`attachment; filename="panel-base-${release.version}-starter.zip"`,'Content-Length':String(file.size),'ETag':file.httpEtag,'X-Panel-Base-Release':release.contentHash});
   return new Response(request.method==='HEAD'?null:file.body,{headers});
  }catch{return unavailable();}
 }
};
