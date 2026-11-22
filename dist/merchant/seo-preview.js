import {element} from '../atoms/ui.js';
import {input,field,button} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';

/** Application-owned read-only preview. The host binds the exact draft and its authorized source. */
export function createSEOPreview({initial,getDraft,load,isCurrent=()=>true}){
 const title=input({value:initial?.title||'',readOnly:true,'aria-label':'Suggested search title'}),description=input({type:'textarea',value:initial?.description||'',readOnly:true,rows:3,'aria-label':'Suggested search description'}),status=element('p',{role:'status'},initial?'Automatic SEO uses the final reviewed public description when a new listing is created.':'Preview the reviewed description to see its search text.');
 let revision=0;
 const preview=button('Preview SEO from description',{onClick:async()=>{
  const snapshot=structuredClone(getDraft()),source=JSON.stringify(snapshot),own=++revision;preview.disabled=true;status.textContent='Preparing search preview…';
  try{const result=await load(snapshot);if(!isCurrent()||own!==revision)return;if(JSON.stringify(getDraft())!==source){status.textContent='The description changed during preview. Preview again to use the current draft.';return;}title.value=result.title;description.value=result.description;status.textContent='Preview only. New-listing approval uses the final checked description; existing Shopify SEO is preserved.';}
  catch(error){if(isCurrent()&&own===revision)status.textContent=error.message;}
  finally{if(isCurrent()&&own===revision)preview.disabled=false;}
 }});
 const root=stack([field('Suggested search title',title),field('Suggested search description',description),preview,status]);
 root.sourceChanged=()=>{revision++;preview.disabled=false;status.textContent='Description changed. Preview again; automatic SEO will use the final saved description.';};
 return root;
}
