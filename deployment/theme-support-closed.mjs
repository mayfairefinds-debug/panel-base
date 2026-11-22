export default {
 fetch(request) {
 return new Response(request.method === 'HEAD' ? null : 'This page is no longer available.\n', {status:410,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 }
};
