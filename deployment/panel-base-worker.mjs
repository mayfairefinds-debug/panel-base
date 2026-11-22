// Deployment adapter only. Browser kit and customer data remain independent.
export default {
 async fetch(request,env){
  if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}});
  const url=new URL(request.url);
  if(url.pathname==='/'){
   url.pathname='/index.html';
   return env.ASSETS.fetch(new Request(url,request));
  }
  return env.ASSETS.fetch(request);
 }
};
