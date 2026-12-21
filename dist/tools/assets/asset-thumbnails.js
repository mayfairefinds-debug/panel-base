import {renderSprite} from '../../core/sprites.js';
import {rasterCanvas} from '../../platform/sprite-images.js';

/** Small cached previews for pinned artwork references. Read-only; the repository stays caller-owned. */
export function createArtworkThumbnails(repository){
 const cache=new Map();
 const key=ref=>ref.assetId+'@'+(ref.versionId??'original');
 function url(reference){
  if(!reference)return Promise.resolve(null);
  const k=key(reference);
  if(!cache.has(k))cache.set(k,repository.document(reference).then(({document})=>rasterCanvas(renderSprite(document)).toDataURL('image/png')).catch(()=>null));
  return cache.get(k);
 }
 /** Fill an <img> once the preview resolves; returns the element for composition. */
 function image(reference,{size=32,alt=''}={}){
  const img=document.createElement('img');Object.assign(img,{alt,width:size,height:size,draggable:false});
  Object.assign(img.style,{imageRendering:'pixelated',objectFit:'contain',width:size+'px',height:size+'px',display:'block',pointerEvents:'none'});
  img.hidden=true;url(reference).then(src=>{if(src){img.src=src;img.hidden=false;}});
  return img;
 }
 return {url,image,forget:reference=>cache.delete(key(reference)),clear:()=>cache.clear()};
}
