import {fileURLToPath} from 'node:url';
import {createStaticHost} from '../../server/static-host.mjs';
import {isKitAsset} from '../../server/kit-assets.mjs';
import {recognitionRoute} from '../../server/recognition.mjs';
import {isMain,listenPreview} from '../../server/preview.mjs';

const pages=new Set(['index','app','startup','style','purchase','storefront-config','system','notes','layers','inventory','peripherals','forms','atom-lab','library','library-page','capability-explorer','capability-catalog','feature-host-demo','feature-workspace','atoms','note-guide','verify','atom-checks','library-checks','notes-checks','input-checks','panel-layout-checks','panel-tools-checks']);
export const isBaseAsset=path=>['/robots.txt','/sitemap.xml'].includes(path)||isKitAsset(path)||/^\/[a-z-]+\.(?:html|js|css)$/.test(path)&&pages.has(path.slice(1).replace(/\.[^.]+$/,''));
export function createBaseServer(){
 let server;server=createStaticHost({root:fileURLToPath(new URL('../../dist/',import.meta.url)),allow:isBaseAsset,
  handle:async(request,response,path)=>{if(path!=='/api/local-recognition')return false;await recognitionRoute(request,response,server.address()?.port);return true;},
 });return server;
}
export const startBase=()=>listenPreview(createBaseServer(),{port:process.env.BASE_PORT||4174,name:'Panel Base'});
if(isMain(import.meta.url))startBase();
