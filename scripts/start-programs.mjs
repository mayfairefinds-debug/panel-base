import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),children=[];let stopping=false;
function stop(code=0){if(stopping)return;stopping=true;process.exitCode=code;for(const child of children)if(child.exitCode===null)child.kill('SIGTERM');}
for(const file of ['apps/panel-base/serve.mjs','apps/merchant-corner/serve.mjs']){
 const child=spawn(process.execPath,[file],{cwd:root,env:process.env,stdio:'inherit'});children.push(child);
 child.once('error',error=>{console.error(error.message);stop(1);});
 child.once('exit',code=>{if(!stopping)stop(code||0);});
}
process.once('SIGINT',()=>stop());process.once('SIGTERM',()=>stop());
