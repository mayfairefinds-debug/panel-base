import {fileURLToPath} from 'node:url';
import {createStaticHost} from '../../server/static-host.mjs';
import {isKitAsset} from '../../server/kit-assets.mjs';
import {recognitionRoute} from '../../server/recognition.mjs';
import {isMain,listenPreview} from '../../server/preview.mjs';

const pages=new Set(['index','app','startup','style','purchase','storefront-config','system','notes','layers','inventory','peripherals','forms','atom-lab','library','library-page','capability-explorer','capability-catalog','feature-host-demo','feature-workspace','atoms','note-guide','verify','atom-checks','library-checks','notes-checks','input-checks','panel-layout-checks','panel-tools-checks','game-workspace','game-project','game-source','game-project-panel','game-bank-panel','game-scene-panel','game-hierarchy-panel','game-definitions','game-fields','game-inspector-panel','game-definitions-panel','game-preview','game-preview-panel','game-world-map','game-rule','game-rule-form','game-research-panels']);
const embedFiles=new Set(['loader.js','runtime.js','manifest.js','host.js','embed.css','record.css','tokens.css','index.html','builder.js','builder.css','example.json']);
export const isBaseAsset=path=>embedFiles.has(path.startsWith('/embed/')?path.slice(7):'')||['/robots.txt','/sitemap.xml'].includes(path)||isKitAsset(path)||/^\/data\/[a-z-]+\.md$/.test(path)||/^\/[a-z-]+\.(?:html|js|css)$/.test(path)&&pages.has(path.slice(1).replace(/\.[^.]+$/,''));
const distRoot=fileURLToPath(new URL('../../dist/',import.meta.url));
const docsRoot=fileURLToPath(new URL('../../docs/',import.meta.url));
export function createBaseServer(){
 let server;server=createStaticHost({root:distRoot,allow:isBaseAsset,
  handle:async(request,response,path)=>{
   if(path==='/data/spine.md'){
    const {readFile}=await import('node:fs/promises');
    const text=await readFile(docsRoot+'SPINE.md','utf8').catch(()=>null);
    if(text!==null){response.writeHead(200,{'Content-Type':'text/markdown; charset=utf-8','Cache-Control':'no-cache'});response.end(text);return true;}
   }
   if(path==='/data/dictionary.json'){
    const {readFile}=await import('node:fs/promises');
    const scriptsRoot=fileURLToPath(new URL('../../scripts/',import.meta.url));
    const text=await readFile(scriptsRoot+'project-dictionary.json','utf8').catch(()=>null);
    if(text!==null){response.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-cache'});response.end(text);return true;}
   }
   if(path!=='/api/local-recognition')return false;await recognitionRoute(request,response,server.address()?.port);return true;
  },
 });return server;
}
export const startBase=()=>listenPreview(createBaseServer(),{port:process.env.BASE_PORT||4174,name:'Panel Base'});
if(isMain(import.meta.url))startBase();
