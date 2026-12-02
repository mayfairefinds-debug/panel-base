// Original Android asset packaging; copies the existing kit byte-for-byte, never rewrites it.
import {readFile,writeFile,mkdir,readdir,lstat,copyFile,rm} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {verifyReferences} from './package-panel-base.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)), android=join(root,'android/ai-chat');
const destination=join(android,'app/src/main/assets/ui');
// All reusable kit directories are included, along with only this application's root assets.
// No Merchant modules, accounts, service source, fixtures or owner data are bundled.
const kit=['core','platform','atoms','display','charts','components','effects','presets','ai-chat'];
const files=[];
async function collect(path){for(const item of await readdir(join(root,'dist',path),{withFileTypes:true})){const name=path+'/'+item.name;if(item.isSymbolicLink())throw Error('Symlink rejected: '+name);if(item.isDirectory())await collect(name);else if(item.isFile() && /\.(js|css|svg)$/.test(name))files.push(name);}}
for(const path of kit)await collect(path);
files.push('ai-chat.html','tokens.css','library.css');
const manifest={source:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),llama:'74d4f5b041ad837153b0e90fc864b8290e01d8d5',files:{}};
const payload=new Map(await Promise.all(files.map(async name=>[name,await readFile(join(root,'dist',name))])));
verifyReferences(payload);
// This directory contains only generated copies, never author sources or user data.
await rm(destination,{recursive:true,force:true});
for(const name of files.sort()){
  const source=join(root,'dist',name);if(!(await lstat(source)).isFile())throw Error('Nonregular asset');
  const bytes=await readFile(source),target=join(destination,name);await mkdir(dirname(target),{recursive:true});await copyFile(source,target);
  manifest.files[name]=createHash('sha256').update(bytes).digest('hex');
}
await mkdir(join(android,'app/src/main/assets'),{recursive:true});
await writeFile(join(android,'app/src/main/assets/source-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
await copyFile(join(android,'THIRD-PARTY-NOTICES.txt'),join(android,'app/src/main/assets/THIRD-PARTY-NOTICES.txt'));
await copyFile(join(android,'LLVM-LICENSE.txt'),join(android,'app/src/main/assets/LLVM-LICENSE.txt'));
console.log(`Prepared ${files.length} original Panel-Base assets`);
if(!process.argv.includes('--assets-only')){
  const llama=join(android,'vendor/llama.cpp');
  const actual=execFileSync('git',['-C',llama,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
  if(actual!==manifest.llama)throw Error('llama.cpp must be checked out at '+manifest.llama);
  execFileSync(process.env.AIC_GRADLE || 'gradle',['--no-daemon','assembleDebug'],{cwd:android,stdio:'inherit'});
}
