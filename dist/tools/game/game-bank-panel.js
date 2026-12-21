import {element} from '../../atoms/ui.js';
import {button,input,field} from '../../atoms/inputs.js';
export function mountGameBankPanel(panel,source,{assetRepository=null,thumbnails=null}={}){
 const name=input({maxlength:120,'aria-label':'Tile name'});
 const walkable=input({type:'checkbox',checked:true,'aria-label':'Tile walkable'});
 const tiles=element('div',{className:'toolbar','aria-label':'Tile bank'});
 const selection=element('p');
 let target;
 const add=button('Add tile',{id:'game-add-tile',onClick:()=>{if(source.edit(target,{type:'tile',id:source.newId(),name:name.value.trim(),walkable:walkable.checked}))name.value='';}});
 const permission=button('Toggle selected tile permission',{onClick:()=>{const t=target.project?.tiles.find(t=>t.id===target.brushId);if(t)source.edit(target,{type:'permission',id:t.id,walkable:!t.walkable});}});
 // Tile art: pin a saved Draw/asset version to the selected tile so maps show the picture.
 const art=element('select',{'aria-label':'Tile art'}),artStatus=element('output',{role:'status','aria-live':'polite'});
 async function refreshArt(){if(!assetRepository)return;const rows=await assetRepository.list();const keep=art.value;art.replaceChildren(element('option',{value:''},rows.length?'Choose saved artwork':'No saved artwork yet'),...rows.map(a=>element('option',{value:JSON.stringify({assetId:a.id,versionId:a.activeVersionId})},a.name+(a.activeVersionId?'':' (original)'))));if([...art.options].some(o=>o.value===keep))art.value=keep;}
 const setArt=button('Use art on selected tile',{onClick:()=>{const t=target.project?.tiles.find(t=>t.id===target.brushId);if(!t){artStatus.textContent='Select a tile brush first.';return;}if(!art.value){artStatus.textContent='Choose saved artwork.';return;}const ref=JSON.parse(art.value);thumbnails?.forget(ref);if(source.edit(target,{type:'tile-art',id:t.id,art:ref}))artStatus.textContent='Pinned art to '+t.name+'. Later edits need re-pinning to update the map.';else artStatus.textContent=source.snapshot.message;}});
 const clearArt=button('Remove tile art',{onClick:()=>{const t=target.project?.tiles.find(t=>t.id===target.brushId);if(t&&source.edit(target,{type:'tile-art',id:t.id,art:null}))artStatus.textContent='Tile art removed.';}});
 // Config option: when on, tiles re-pin to the newest saved version of their art (Draw saves, or on enable/open).
 const FOLLOW_KEY='base-game-follow-art';
 const follow=input({type:'checkbox','aria-label':'Update map tiles when art is saved in Draw'});
 try{follow.checked=localStorage.getItem(FOLLOW_KEY)==='1';}catch{}
 let syncing=false;
 async function syncArt(only){
  if(!follow.checked||!assetRepository||syncing||!target?.project||target.blocked)return;
  const pinned=target.project.tiles.filter(t=>t.art&&(!only||t.art.assetId===only.assetId));if(!pinned.length)return;
  syncing=true;
  try{
   const latest=new Map((await assetRepository.list()).map(a=>[a.id,a.activeVersionId]));let n=0;
   for(const t of pinned){const v=only&&only.assetId===t.art.assetId?only.versionId:latest.get(t.art.assetId);if(v&&v!==t.art.versionId&&source.edit(target,{type:'tile-art',id:t.id,art:{assetId:t.art.assetId,versionId:v}}))n++;}
   if(n){thumbnails?.clear?.();artStatus.textContent='Updated '+n+' tile'+(n>1?'s':'')+' to the latest art.';}
  }catch(e){artStatus.textContent='Tile art not updated: '+e.message;}finally{syncing=false;}
 }
 follow.addEventListener('change',()=>{try{localStorage.setItem(FOLLOW_KEY,follow.checked?'1':'0');}catch{}if(follow.checked)syncArt();});
 const stopSaved=assetRepository?.onSaved?.(ref=>syncArt(ref))??(()=>{});
 const refreshArtButton=button('Refresh art list',{onClick:()=>refreshArt().catch(e=>{artStatus.textContent=e.message;})});
 const artTools=assetRepository?element('details',{open:true},[element('summary',{},'Tile art'),field('Artwork',art),setArt,clearArt,refreshArtButton,element('label',{style:{display:'flex',gap:'6px',alignItems:'center'}},[follow,'Update map tiles when art is saved in Draw']),artStatus]):element('span');
 art.addEventListener('focus',()=>refreshArt().catch(()=>{}));refreshArt().catch(()=>{});
 const root=element('section',{className:'section-content'},[field('Tile name',name),field('Walkable',walkable),add,selection,tiles,permission,artTools]);
 panel.append(root);
 let lastProject=null;
 const stop=source.subscribe(s=>{
  target=s;if(s.project&&s.project!==lastProject&&lastProject?.id!==s.project.id){queueMicrotask(()=>syncArt());}lastProject=s.project;add.disabled=!s.project||s.blocked;permission.disabled=!s.brushId||s.blocked;
  const brush=s.project?.tiles.find(t=>t.id===s.brushId);
  selection.textContent=brush?'Brush: '+brush.name:'Brush: erase';
  tiles.replaceChildren(button('Erase',{'aria-pressed':String(!brush),disabled:!s.project||s.blocked,onClick:()=>source.selectBrush(s,null)}),...(s.project?.tiles||[]).map(t=>{const b=button(t.name+' · '+(t.walkable?'walkable':'blocked'),{'aria-pressed':String(s.brushId===t.id),disabled:s.blocked,onClick:()=>source.selectBrush(s,t.id),style:{display:'inline-flex',alignItems:'center',gap:'6px'}});if(thumbnails&&t.art)b.prepend(thumbnails.image(t.art,{size:20,alt:''}));return b;}));
  setArt.disabled=clearArt.disabled=!brush||s.blocked;
 });
 return ()=>{stop();stopSaved();root.remove();};
}
