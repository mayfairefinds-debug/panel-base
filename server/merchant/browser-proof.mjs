import {randomBytes,createPublicKey,verify} from 'node:crypto';
const invalid=()=>Object.assign(new Error('Use the original browser or sign in again.'),{status:401});
export function publicBrowserKey(value){
 if(value?.kty!=='EC'||value.crv!=='P-256'||!['x','y'].every(k=>typeof value[k]==='string'&&/^[a-zA-Z0-9_-]{43}$/.test(value[k])))throw invalid();
 const key={kty:'EC',crv:'P-256',x:value.x,y:value.y};try{createPublicKey({key,format:'jwk'});}catch{throw invalid();}return key;
}
/** Standard P-256 signatures over origin/action-bound single-use server challenges. */
export function browserChallenges({now=Date.now}={}){
 const challenges=new Map();
 return {
  issue({origin,action,key,sessionId}){for(const [id,value]of challenges)if(value.expires<=now())challenges.delete(id);if(challenges.size>=1000)throw Object.assign(Error('Wait before trying again.'),{status:429});
   const publicKey=publicBrowserKey(key),id=randomBytes(32).toString('base64url'),payload=JSON.stringify(['merchant-browser-proof-v1',origin,action,id]);challenges.set(id,{origin,action,sessionId,key:publicKey,payload,expires:now()+60000});return {required:true,id,payload};
  },
  consume(proof,{origin,action,sessionId}){const value=challenges.get(proof?.id);if(value)challenges.delete(proof.id);
   if(!value||value.expires<=now()||value.origin!==origin||value.action!==action||value.sessionId!==sessionId||typeof proof.signature!=='string'||!/^[a-zA-Z0-9_-]{86}$/.test(proof.signature))throw invalid();
   let valid=false;try{valid=verify('sha256',Buffer.from(value.payload),{key:createPublicKey({key:value.key,format:'jwk'}),dsaEncoding:'ieee-p1363'},Buffer.from(proof.signature,'base64url'));}catch{}
   if(!valid)throw invalid();return value.key;
  },
 };
}
