import {element} from '../atoms/ui.js';
/** Lazy, scoped photo preview shared by inventory cards and running orders. */
export function itemThumbnail(item,load){
 const root=element('div',{'data-item-thumbnail':''}),placeholder=element('span',{},load||item.main_image_url?'Loading image…':'No image'),image=element('img',{alt:item.listing_title||item.title||'Inventory item',loading:'lazy',referrerPolicy:'no-referrer',style:{width:'100%',height:'var(--item-thumbnail-height,150px)',objectFit:'contain'}});root.style.minHeight='var(--item-thumbnail-height,150px)';root.append(placeholder);
 const controller=new AbortController();let release,started=false,observer;
 async function start(){if(started||controller.signal.aborted)return;started=true;observer?.disconnect();try{const resource=load?await load(item,controller.signal):null;if(controller.signal.aborted){resource?.release?.();return;}if(resource?.url){release=resource.release;image.src=resource.url;placeholder.replaceWith(image);}else if(item.main_image_url){const url=new URL(item.main_image_url);if(url.protocol==='https:'&&!url.username&&!url.password){image.src=url.href;placeholder.replaceWith(image);}else placeholder.textContent='No image';}else placeholder.textContent='No image';}catch{if(!controller.signal.aborted)placeholder.textContent='Image unavailable';}}
 if(typeof IntersectionObserver==='function'){observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))start();});observer.observe(root);}else start();
 root.dispose=()=>{controller.abort();observer?.disconnect();release?.();image.removeAttribute('src');};return root;
}
