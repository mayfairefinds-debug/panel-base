import {fileURLToPath} from 'node:url';
import {createStaticHost} from '../../server/static-host.mjs';
import {isKitAsset} from '../../server/kit-assets.mjs';
import {isMain,listenPreview} from '../../server/preview.mjs';
export const isMayfaireAsset=path=>isKitAsset(path)||path==='/mayfaire-fire.html'||path==='/storefront-config.js'||/^\/mayfaire-fire\/[a-z-]+\.(?:js|css|svg)$/.test(path);
export const createMayfaireServer=()=>createStaticHost({root:fileURLToPath(new URL('../../dist/',import.meta.url)),entry:'mayfaire-fire.html',allow:isMayfaireAsset});
export const startMayfaire=()=>listenPreview(createMayfaireServer(),{port:process.env.MAYFAIRE_PORT||4176,name:'Mayfaire Fire'});
if(isMain(import.meta.url))startMayfaire();
