// Review the actual upload ZIP with the portable static server, without publishing.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {prepareMayfaire} from './prepare-mayfaire-fire.mjs';
import {createPreview} from './release/serve.mjs';
import {filesUnder,sha256} from './release/verify.mjs';
const temp=await mkdtemp(join(tmpdir(),'mayfaire-zip-'));let server,child;
async function run(cmd,args,env=process.env){child=spawn(cmd,args,{stdio:'inherit',env});const [code]=await once(child,'exit');child=null;if(code!==0)throw Error(`${cmd} exited ${code}`);}
try{
 const bundle=await prepareMayfaire();await run('unzip',['-q',bundle.receipt.archive,'-d',temp]);
 const expected=Object.keys(bundle.files).filter(path=>path!=='/_mayfaire-release.json').map(path=>path.slice(1)).sort();
 if(JSON.stringify(await filesUnder(temp))!==JSON.stringify(expected))throw Error('ZIP contents do not match the prepared public tree');
 for(const path of expected)if(sha256(await readFile(join(temp,path)))!==bundle.files['/'+path].sha256)throw Error('ZIP integrity mismatch');
 server=createPreview({root:temp,prefix:'/shop'});server.listen(0,'127.0.0.1');await once(server,'listening');
 const origin=`http://127.0.0.1:${server.address().port}/shop`;
 await run(process.execPath,['scripts/mayfaire-storefront-browser-check.mjs'],{...process.env,MAYFAIRE_URL:origin});
 console.log(`Verified extracted Mayfaire ZIP: ${expected.length} files, ${bundle.release.contentHash}.`);
}finally{if(child&&child.exitCode===null){child.kill('SIGTERM');await once(child,'exit');}if(server)await new Promise(resolve=>server.close(resolve));await rm(temp,{recursive:true,force:true});}
