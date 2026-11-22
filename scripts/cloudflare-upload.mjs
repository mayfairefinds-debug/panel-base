// Connected-tool bridge: short-lived upload authorization enters only on stdin.
import {prepareCloudflare} from './cloudflare-release.mjs';
import {prepareMayfaire} from './prepare-mayfaire-fire.mjs';

const bundle=process.argv.includes('--mayfaire')?await prepareMayfaire():await prepareCloudflare();
if(process.stdin.isTTY)process.stdin.setRawMode(true);
console.log('Ready for short-lived asset upload session on stdin (input hidden).');
const input=await new Promise((resolve,reject)=>{
 let text='';
 process.stdin.setEncoding('utf8');process.stdin.resume();
 const receive=chunk=>{
  text+=chunk;
  if(text.length>100000){reject(Error('Upload session input too large'));return;}
  if(/[\r\n]/.test(text)){process.stdin.off('data',receive);process.stdin.pause();process.stdin.unref?.();resolve(text.trim());}
 };
 process.stdin.on('data',receive);process.stdin.on('error',reject);
});
try{
 const session=JSON.parse(input);
 if(typeof session.jwt!=='string'||!Array.isArray(session.buckets))throw Error('Invalid upload session');
 console.log(`Upload session received: ${session.buckets.length} batches.`);
 const byHash=new Map(Object.values(bundle.files).map(file=>[file.hash,file]));
 let completion=session.buckets.length?null:session.jwt;
 for(const [index,bucket] of session.buckets.entries()){
  console.log(`Uploading batch ${index+1}/${session.buckets.length} (${bucket.length} files).`);
  const form=new FormData();
  for(const hash of bucket){const file=byHash.get(hash);if(!file)throw Error('Upload session does not match prepared local files');form.append(hash,new Blob([file.base64],{type:file.contentType}),hash);}
  const response=await fetch(`https://api.cloudflare.com/client/v4/accounts/${bundle.config.accountId}/workers/assets/upload?base64=true`,{method:'POST',headers:{Authorization:`Bearer ${session.jwt}`},body:form,signal:AbortSignal.timeout(45000)});
  if(!response.ok)throw Error(`Asset upload rejected (${response.status})`);
  const result=await response.json();if(result.success===false)throw Error('Asset upload failed');
  completion=result.result?.jwt||result.jwt||completion;
  console.log(`Batch ${index+1} accepted (${response.status}).`);
 }
 if(!completion)throw Error('No complete asset set confirmed');
 // The owning orchestration captures this response without printing the token.
 console.log(JSON.stringify({completionToken:completion,contentHash:bundle.release.contentHash,buckets:session.buckets.length}));
}catch(error){console.error(error.message);process.exitCode=1;}
