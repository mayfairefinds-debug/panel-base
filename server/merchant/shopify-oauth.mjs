import {randomBytes,createHash} from 'node:crypto';
import {canonicalShop,verifyOAuthCallback,exchangeShopifyToken,appScopes} from '../../supabase/functions/_shared/shopify-app.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(message,status=400)=>Object.assign(Error(message),{status});
/** Short-lived, browser-bound handoff. Restart cancels unfinished authorization. */
export function shopifyOAuth({clientId,clientSecret,fetch:request=fetch,now=Date.now(),save,authorize}) {
 const pending=new Map();const configured=Boolean(clientId&&clientSecret);
 const callbackPath='/api/merchant/connections/shopify/callback';
 function cookie(value,origin){return `${new URL(origin).protocol==='https:'?'__Secure-merchant_shopify':'merchant_shopify_dev'}=${value}; Path=${callbackPath}; HttpOnly; SameSite=Lax; Max-Age=${value?600:0}${origin.startsWith('https:')?'; Secure':''}`;}
 return Object.freeze({configured,dispose(){for(const flow of pending.values())clearTimeout(flow.timer);pending.clear();},
 async start({session,domain,version,origin,res}){
  if(!configured)throw fail('Shopify app connection is not configured yet.',503);
  if(!origin.startsWith('https:'))throw fail('Shopify connection needs the configured HTTPS application address.',503);
  canonicalShop(domain);if(!Number.isSafeInteger(version)||version<0)throw fail('Refresh connections before linking Shopify.');
  await authorize(session);
  for(const[key,value]of pending)if(value.expires<=now()){clearTimeout(value.timer);pending.delete(key);}
  if(pending.size>=1000)throw fail('Too many unfinished connections. Try later.',429);
  const state=randomBytes(32).toString('hex'),browser=randomBytes(32).toString('hex');
  const key=hash(state),timer=setTimeout(()=>pending.delete(key),600000);timer.unref?.();
  pending.set(key,{session,domain,version,origin,browser:hash(browser),expires:now()+600000,timer});
  const url=new URL(`https://${domain}/admin/oauth/authorize`);url.search=new URLSearchParams({client_id:clientId,scope:appScopes.join(','),redirect_uri:origin+callbackPath,state}).toString();
  res.setHeader('Set-Cookie',cookie(browser,origin));return {authorizationUrl:url.href};
 },
 async callback(req,res,{url,origin}){
  res.setHeader('Referrer-Policy','no-referrer');
  const state=url.searchParams.get('state')||'',key=hash(state),flow=pending.get(key);
  const browser=req.headers.cookie?.split(';').map(v=>v.trim()).find(v=>v.startsWith('__Secure-merchant_shopify=')||v.startsWith('merchant_shopify_dev='))?.split('=')[1]||'';
  if(!flow||flow.origin!==origin||flow.expires<=now()||hash(browser)!==flow.browser)throw fail('Shopify authorization expired or belongs to another browser. Connect again.');
  const shop=await verifyOAuthCallback(url.searchParams,clientSecret,now());
  if(shop!==flow.domain)throw fail('Shopify returned a different store.');
  const code=url.searchParams.get('code');if(!code||code.length>2000)throw fail('Shopify authorization was not completed.');
  if(pending.get(key)!==flow)throw fail('Shopify authorization was already used.');clearTimeout(flow.timer);pending.delete(key);res.setHeader('Set-Cookie',cookie('',origin));
  await authorize(flow.session);
  const credential=await exchangeShopifyToken({shop,clientId,clientSecret,code,fetch:request,now:now()});
  await save(flow.session,{action:'oauth_save',provider:'shopify',domain:shop,expected_version:flow.version,credential});
  res.writeHead(303,{Location:'/merchant.html?shopify=connected&workspace='+encodeURIComponent(flow.session.workspaceId),'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});res.end();
 }
 });
}
