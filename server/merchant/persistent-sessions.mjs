import {browserChallenges} from './browser-proof.mjs';
import {createHash,randomBytes} from 'node:crypto';
const lifetime=30*24*60*60*1000;
const hash=value=>createHash('sha256').update(value).digest('hex');
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
function failure(status,message){return Object.assign(new Error(message),{status});}
export function persistentSessions({config,store,fetch:request=globalThis.fetch,now=Date.now}){
 const provider=new URL(config.url);if(provider.protocol!=='https:'||provider.username||provider.password||!['','/'].includes(provider.pathname)||provider.search||provider.hash)throw new TypeError('Trusted HTTPS Auth origin required');
 const sessions=new Map(),refreshing=new Map(),challenges=browserChallenges({now});let loadError;
 const ready=store.read().then(entries=>{if(!Array.isArray(entries))throw Error('Invalid session store');for(const [id,entry]of entries)if(/^[a-f0-9]{64}$/.test(id)&&entry.absoluteExpiry>now()&&uuid(entry.user?.id)&&typeof entry.refreshToken==='string')sessions.set(id,entry);}).catch(error=>{loadError=error;});
 const persist=()=>store.write([...sessions]);
 async function upstream(path,body,accessToken){let response;try{response=await request(config.url+'/auth/v1/'+path,{method:body?'POST':'GET',headers:{apikey:config.key,'Content-Type':'application/json',...(accessToken?{Authorization:`Bearer ${accessToken}`}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(20000)});}catch{throw failure(502,'Could not reach sign-in. Try again.');}if(!response.ok)throw failure(response.status===429?429:response.status>=500?502:401,response.status===429?'Too many attempts. Wait before trying again.':'Sign-in could not be confirmed.');if(response.status===204)return null;try{const text=await response.text();return text?JSON.parse(text):null;}catch{throw failure(502,'Sign-in returned an unreadable response.');}}
 function tokenData(data,absoluteExpiry){if(!uuid(data?.user?.id)||!data.user.email_confirmed_at||data.user.is_anonymous===true||typeof data.user.email!=='string'||typeof data.access_token!=='string'||!data.access_token||data.access_token.length>65536||/\s/.test(data.access_token)||typeof data.refresh_token!=='string'||!data.refresh_token||!Number.isSafeInteger(data.expires_in)||data.expires_in<1||data.expires_in>604800)throw failure(502,'Sign-in returned an invalid session.');return {accessToken:data.access_token,refreshToken:data.refresh_token,expiresAt:now()+data.expires_in*1000,absoluteExpiry,user:{id:data.user.id,email:data.user.email}};}
 function publicSession(entry){return {accessToken:entry.accessToken,expiresAt:entry.expiresAt,user:entry.user};}
 async function refresh(id){if(refreshing.has(id))return refreshing.get(id);const entry=sessions.get(id);if(!entry||entry.absoluteExpiry<=now())throw failure(401,'Sign in again.');const pending=(async()=>{try{const data=await upstream('token?grant_type=refresh_token',{refresh_token:entry.refreshToken});const next={...tokenData(data,entry.absoluteExpiry),browserKey:entry.browserKey};if(next.absoluteExpiry<=now())throw failure(401,'Sign in again.');if(next.user.id!==entry.user.id)throw failure(401,'Session identity changed.');Object.assign(entry,next);if(sessions.get(id)!==entry)throw failure(401,'Signed out.');await persist();return publicSession(entry);}catch(error){if(error.status===401){sessions.delete(id);await persist();}throw error;}finally{refreshing.delete(id);}})();refreshing.set(id,pending);return pending;}
 async function revoke(id){const entry=sessions.get(id);sessions.delete(id);let storageError;try{await persist();}catch(error){storageError=error;}if(entry){try{await refreshing.get(id);}catch{}await upstream('logout?scope=local',{},entry.accessToken);}if(storageError)throw storageError;}
 return Object.freeze({async revokeUser(userId){await ready;if(loadError)throw Error('Secure session storage is unavailable.');for(const[id,entry]of sessions)if(entry.user.id===userId)sessions.delete(id);await persist();},async handle(req,res,{path,origin}){
  const secure=new URL(origin).protocol==='https:';if(!secure&&!['127.0.0.1','localhost','[::1]'].includes(new URL(origin).hostname))throw failure(503,'Persistent sign-in requires HTTPS.');
  const name=secure?'__Host-merchant_session':'merchant_session_dev';
  const cookie=value=>`${name}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${value?lifetime/1000:0}${secure?'; Secure':''}`;
  const reply=(status,value,setCookie)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store',Pragma:'no-cache',...(setCookie?{'Set-Cookie':setCookie}:{})});res.end(JSON.stringify(value));};
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-mayfaire']!=='1'||req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')return reply(403,{error:'Use the application to manage sign-in.'});
  await ready;if(loadError)return reply(503,{error:'Secure session storage is unavailable.'});
  const raw=req.headers.cookie?.split(';').map(p=>p.trim()).find(p=>p.startsWith(name+'='))?.slice(name.length+1)||'',id=/^[a-f0-9]{64}$/.test(raw)?hash(raw):null;
  try{
   let length=0,chunks=[];for await(const chunk of req){length+=chunk.length;if(length>10000)throw failure(413,'Sign-in request too large.');chunks.push(chunk);}let body;try{body=JSON.parse(Buffer.concat(chunks).toString()||'{}');}catch{throw failure(400,'Invalid sign-in request.');}
   if(path==='/api/auth/challenge'){
    if(!['login','session','logout'].includes(body.action))throw failure(400,'Invalid sign-in action.');
    if(body.action!=='login'&&(!id||!sessions.has(id)))return reply(200,{required:false});
    const key=body.action==='login'?body.publicKey:sessions.get(id)?.browserKey;
    if(!key)throw failure(401,'Sign in again.');
    return reply(200,challenges.issue({origin,action:body.action,key,sessionId:body.action==='login'?null:id}));
   }
   const action=path.split('/').at(-1);let browserKey;
   if(action==='login'||id&&sessions.has(id))browserKey=challenges.consume(body.browserProof,{origin,action,sessionId:action==='login'?null:id});
   if(path==='/api/auth/logout'){await revoke(id);return reply(200,{ok:true},cookie(''));}
   if(path==='/api/auth/session'){
    if(!id||!sessions.has(id))return reply(200,{session:null},cookie(''));
    const entry=sessions.get(id);if(entry.absoluteExpiry<=now()){sessions.delete(id);await persist();return reply(200,{session:null},cookie(''));}
    const session=await refresh(id);return reply(200,{session});
   }
   if(path!=='/api/auth/login')return reply(404,{error:'Not found.'});
   if(typeof body.email!=='string'||!body.email.trim()||body.email.length>320||typeof body.password!=='string'||!body.password||body.password.length>4096)throw failure(400,'Enter email and password.');
   const data=await upstream('token?grant_type=password',{email:body.email.trim(),password:body.password});body.password='';const entry={...tokenData(data,now()+lifetime),browserKey};
   if(res.destroyed){try{await upstream('logout?scope=local',{},entry.accessToken);}catch{}return;}
   if(id)try{await revoke(id);}catch{}
   for(const [key,value]of sessions)if(value.absoluteExpiry<=now())sessions.delete(key);
   if(sessions.size>=1000)throw failure(503,'Session capacity reached. Try later.');
   const opaque=randomBytes(32).toString('hex'),sid=hash(opaque);sessions.set(sid,entry);try{await persist();}catch(error){sessions.delete(sid);throw error;}
   return reply(200,{session:publicSession(entry)},cookie(opaque));
  }catch(error){const status=error.status||503;return reply(status,{error:status===401?'Sign in again.':status===502?'Could not reach sign-in. Try again.':status===429?'Too many attempts. Wait before trying again.':'Secure sign-in could not finish.'},status===401||path==='/api/auth/logout'?cookie(''):undefined);}
 }});
}
