import {readFile} from 'node:fs/promises';
import {collectPayload} from './package-panel-base.mjs';

try{
 const {manifest}=await collectPayload();
 const config=JSON.parse(await readFile(new URL('../deployment/panel-base.json',import.meta.url),'utf8'));
 const origin=`https://${config.hostname}`;
 const response=await fetch(`${origin}/_base-release.json`,{cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error(`Live release status unavailable (${response.status})`);
 const live=await response.json();
 console.log(JSON.stringify({origin,policy:'Publish only when explicitly chosen',working:{version:manifest.version,contentHash:manifest.contentHash},published:{version:live.version,contentHash:live.contentHash},hasUnpublishedChanges:manifest.contentHash!==live.contentHash},null,2));
}catch(error){console.error(error.message);process.exitCode=1;}
