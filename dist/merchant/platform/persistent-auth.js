import {createBrowserProof} from './browser-proof.js';
import {DataAccessError} from './supabase-rest.js';
/** Browser keeps access tokens in memory only; the opaque cookie is HttpOnly. */
export function createPersistentAuth({signUp,fetch:request=globalThis.fetch,now=Date.now,origin=globalThis.location?.origin,backendOrigin,browserProof=createBrowserProof()}={}){
 const trustedBackend=backendOrigin?new URL(backendOrigin).origin:null;let current=null,epoch=0,restoring,disposed=false;let mutations=Promise.resolve();const issued=new Set(),listeners=new Set();
 const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('merchant-session'):null;
 function invalidate(notify=false,reason='Your session ended.'){epoch++;current=null;issued.clear();if(notify)for(const listener of listeners)listener(reason);}
 if(channel)channel.onmessage=event=>{if(event.data?.type==='signed-out')invalidate(true,'Signed out in another tab.');};
 async function send(action,body,signal){signal?.throwIfAborted();let response;try{response=await request(`/api/merchant/auth/${action}`,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal,headers:{'Content-Type':'application/json','X-Mayfaire':'1'},body:JSON.stringify(body||{})});}catch{signal?.throwIfAborted();throw new DataAccessError('network_error','Could not reach secure sign-in. Try again.');}
 signal?.throwIfAborted();if(!response.ok){let message=response.status===401?'Sign in again.':'Secure sign-in could not finish.';if(action.startsWith('recovery/')){try{const data=await response.json();if(typeof data.error==='string')message=data.error.slice(0,400);}catch{}}throw new DataAccessError(response.status===429?'rate_limited':response.status===401?'authentication_failed':'network_error',message);}let data;try{data=await response.json();}catch{throw new DataAccessError('invalid_response','Sign-in returned an unreadable response.');}signal?.throwIfAborted();return data;}
 async function call(action,body,signal){
  const challenge=await send('challenge',{action,...(action==='login'?{publicKey:await browserProof.publicKey()}: {})},signal);
  const proof=challenge.required?await browserProof.sign(challenge,origin,action):undefined;
  return send(action,{...body,...(proof?{browserProof:proof}:{})},signal);
 }
 function mutate(action,body,signal){const next=mutations.catch(()=>{}).then(()=>call(action,body,signal));mutations=next.catch(()=>{});return next;}
 function accept(value){if(value===null)return null;if(!value||typeof value.accessToken!=='string'||!value.accessToken||/\s/.test(value.accessToken)||!Number.isFinite(value.expiresAt)||value.expiresAt<=now()||!/^[-0-9a-f]{36}$/i.test(value.user?.id||'')||typeof value.user.email!=='string')throw new DataAccessError('invalid_response','Invalid sign-in session.');current=Object.freeze({accessToken:value.accessToken,expiresAt:value.expiresAt,user:Object.freeze({id:value.user.id,email:value.user.email})});issued.add(current.accessToken);return current;}
 async function restore({signal}={}){if(restoring)return restoring;const own=epoch;const pending=(async()=>{try{const data=await call('session',undefined,signal);if(own!==epoch||disposed)throw new DOMException('Session changed','AbortError');if(data.session===null){current=null;issued.clear();return null;}if(current&&current.user.id!==data.session?.user?.id){invalidate(true);throw new DataAccessError('authentication_failed','Session identity changed.');}return accept(data.session);}catch(error){if(error.code==='authentication_failed'&&own===epoch){invalidate(true);return null;}throw error;}finally{if(restoring===pending)restoring=null;}})();restoring=pending;return pending;}
 async function signOut({signal}={}){invalidate();channel?.postMessage({type:'signed-out'});await mutate('logout',undefined,signal);}
 return Object.freeze({persistent:true,signUp,restore,
  requestRecovery:({email,signal})=>send('recovery/start',{email},signal),
  async completeRecovery({code,password,signal}){const data=await send('recovery/finish',{code,password},signal);if(!data.passwordChanged)throw new DataAccessError('invalid_response','Password change could not be confirmed.');invalidate(true);channel?.postMessage({type:'signed-out'});return data;},
  async signIn({email,password,signal}){invalidate();const own=epoch;const data=await mutate('login',{email,password},signal);if(own!==epoch||disposed)throw new DOMException('Session changed','AbortError');return accept(data.session);},signOut,
  cancel(){signOut().catch(()=>{});},subscribeSignedOut(listener){listeners.add(listener);return ()=>listeners.delete(listener);},
  async fetch(target,options={}){const headers=new Headers(options.headers),token=headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];if(!token)return request(target,options);const own=epoch;if(!issued.has(token)||!current)throw new DOMException('Session changed','AbortError');const url=new URL(target,origin);if(![origin,trustedBackend].includes(url.origin))throw new TypeError('Untrusted authenticated endpoint');if(current.expiresAt-now()<60000){const next=await restore({signal:options.signal});if(!next)throw new DataAccessError('authentication_failed','Sign in again.');}options.signal?.throwIfAborted();if(own!==epoch||!current)throw new DOMException('Session changed','AbortError');headers.set('Authorization',`Bearer ${current.accessToken}`);return request(target,{...options,headers});},
  dispose(){disposed=true;invalidate();listeners.clear();channel?.close();},
 });
}
