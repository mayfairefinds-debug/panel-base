// Public delivery is disabled until a trusted purchase gate is implemented.
export default {
 async fetch(request){
  const url=new URL(request.url),download=url.pathname==='/downloads/panel-base-starter.zip';
  return new Response(download?'A verified purchase download link is required.':'Not found',{
   status:download?403:404,
   headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive'},
  });
 }
};
