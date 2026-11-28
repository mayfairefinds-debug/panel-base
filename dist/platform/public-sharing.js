import { publicShare } from '../core/public-share.js';
/** Device I/O occurs only when explicitly invoked. Never auto-fall back after cancel. */
export async function sharePublic(source,{device=globalThis.navigator}={}){
 const config=publicShare(source);
 if(typeof device?.share!=='function')return {state:'unavailable'};
 try{await device.share({url:config.url,title:config.title,text:config.text});return {state:'shared'};}
 catch(error){return {state:error?.name==='AbortError'?'cancelled':'failed'};}
}
export async function copyPublicURL(source,{device=globalThis.navigator}={}){
 const config=publicShare(source);
 if(typeof device?.clipboard?.writeText!=='function')return {state:'unavailable'};
 try{await device.clipboard.writeText(config.url);return {state:'copied'};}
 catch{return {state:'failed'};}
}
