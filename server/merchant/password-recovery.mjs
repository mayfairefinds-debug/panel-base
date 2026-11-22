import {createHash,randomBytes} from 'node:crypto';
const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(message,status=400)=>Object.assign(Error(message),{status});
/** PKCE keeps the recovery session on the host; email links alone cannot reset a password. */
export function passwordRecovery({config,fetch:request=fetch,now=Date.now,onReset=async()=>{}}){
 const flows=new Map(),recent=new Map();
 async function provider(path,body,{method='POST',token}={}){
  let res;try{res=await request(`${config.url}/auth/v1/${path}`,{method,headers:{apikey:config.key,'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)});}catch{throw fail('Password recovery could not be confirmed. Check your connection before trying again.',502);}
  if(!res.ok)throw fail(res.status===429?'Too many attempts. Wait before trying again.':'Password recovery could not finish. Check the link and password requirements.',res.status===429?429:400);
  const text=await res.text();try{return text?JSON.parse(text):null;}catch{throw fail('Password recovery returned an unreadable response.',502);}
 }
 return {dispose(){for(const flow of flows.values())clearTimeout(flow.timer);flows.clear();recent.clear();},async handle(req,res,{path,origin}){
  const secure=origin.startsWith('https:'),name=secure?'__Host-merchant_recovery':'merchant_recovery_dev';
  const cookie=value=>`${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${value?1800:0}${secure?'; Secure':''}`;
  const reply=(status,data,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','Referrer-Policy':'no-referrer',...(value!==undefined?{'Set-Cookie':cookie(value)}:{})});res.end(JSON.stringify(data));};
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-mayfaire']!=='1'||req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')return reply(403,{error:'Use the application to recover your account.'});
  if(!secure&&!['127.0.0.1','localhost','[::1]'].includes(new URL(origin).hostname))return reply(503,{error:'Recovery requires HTTPS.'});
  let body;try{let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>10000)throw fail('Recovery request too large.',413);chunks.push(chunk);}body=JSON.parse(Buffer.concat(chunks).toString()||'{}');}catch(error){return reply(error.status||400,{error:'Invalid recovery request.'});}
  for(const[key,flow]of flows)if(flow.expires<=now()){clearTimeout(flow.timer);flows.delete(key);};for(const[key,time]of recent)if(time<=now()-60000)recent.delete(key);
  const raw=req.headers.cookie?.split(';').map(v=>v.trim()).find(v=>v.startsWith(name+'='))?.slice(name.length+1)||'',key=hash(raw);
  try{
   if(path.endsWith('/start')){
    if(typeof body.email!=='string'||body.email.length>320||!/^\S+@\S+\.\S+$/.test(body.email))throw fail('Enter an email address.');
    const email=body.email.trim().toLowerCase(),emailKey=hash(email);
    if(recent.has(emailKey))throw fail('Wait before sending another recovery email.',429);
    if(flows.size>=1000)throw fail('Password recovery is busy. Try later.',503);
    recent.set(emailKey,now());clearTimeout(flows.get(key)?.timer);flows.delete(key);
    const opaque=randomBytes(32).toString('hex'),verifier=randomBytes(32).toString('base64url');
    const challenge=createHash('sha256').update(verifier).digest('base64url');
    try{await provider('recover?redirect_to='+encodeURIComponent(origin+'/merchant.html?recovery=1'),{email,code_challenge:challenge,code_challenge_method:'s256'});}catch(error){if(error.status!==400)throw error;}
    const flowKey=hash(opaque),timer=setTimeout(()=>flows.delete(flowKey),1800000);timer.unref?.();
    flows.set(flowKey,{email,verifier,origin,expires:now()+1800000,busy:false,timer});
    return reply(200,{sent:true,message:'If this address has an account, check its recovery email. Open the link in this browser.'},opaque);
   }
   const flow=flows.get(key);if(!flow||flow.expires<=now()||flow.origin!==origin)throw fail('Start password recovery again in this browser.');
   if(flow.busy)throw fail('Password recovery is already running.',409);
   if(typeof body.code!=='string'||!body.code||body.code.length>3000||typeof body.password!=='string'||!body.password||body.password.length>4096)throw fail('Use the recovery link and enter a new password.');
   flow.busy=true;
   try{
    if(!flow.token){
     const data=await provider('token?grant_type=pkce',{auth_code:body.code,code_verifier:flow.verifier});
     if(typeof data?.access_token!=='string'||!data.access_token||data.access_token.length>65536||typeof data.user?.id!=='string'||data.user?.email?.toLowerCase()!==flow.email||!data.user?.email_confirmed_at||data.user.is_anonymous)throw fail('Recovery identity did not match.');
     flow.token=data.access_token;flow.userId=data.user.id;flow.codeHash=hash(body.code);flow.verifier='';
    }
    if(flow.codeHash!==hash(body.code))throw fail('Use the original recovery link.');
    const updated=await provider('user',{password:body.password},{method:'PUT',token:flow.token});body.password='';
    if(updated?.id!==flow.userId)throw fail('Password change could not be confirmed.',502);
    let sessionsRevoked=true;
    try{await onReset(flow.userId);}catch{sessionsRevoked=false;}
    try{await provider('logout?scope=global',{},{token:flow.token});}catch{sessionsRevoked=false;}
    clearTimeout(flow.timer);flows.delete(key);return reply(200,{passwordChanged:true,sessionsRevoked},'');
   }finally{flow.busy=false;body.password='';}
  }catch(error){body.password='';return reply(error.status||502,{error:error.message||'Password recovery could not finish.'});}
 }};
}
