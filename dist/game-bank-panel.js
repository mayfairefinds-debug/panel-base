import {element} from './atoms/ui.js';
import {button,input,field} from './atoms/inputs.js';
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
 const refreshArtButton=button('Refresh art list',{onClick:()=>refreshArt().catch(e=>{artStatus.textContent=e.message;})});
 const artTools=assetRepository?element('details',{open:true},[element('summary',{},'Tile art'),field('Artwork',art),setArt,clearArt,refreshArtButton,artStatus]):element('span');
 art.addEventListener('focus',()=>refreshArt().catch(()=>{}));refreshArt().catch(()=>{});
 const root=element('section',{className:'section-content'},[field('Tile name',name),field('Walkable',walkable),add,selection,tiles,permission,artTools]);
 panel.append(root);
 const stop=source.subscribe(s=>{
  target=s;add.disabled=!s.project||s.blocked;permission.disabled=!s.brushId||s.blocked;
  const brush=s.project?.tiles.find(t=>t.id===s.brushId);
  selection.textContent=brush?'Brush: '+brush.name:'Brush: erase';
  tiles.replaceChildren(button('Erase',{'aria-pressed':String(!brush),disabled:!s.project||s.blocked,onClick:()=>source.selectBrush(s,null)}),...(s.project?.tiles||[]).map(t=>{const b=button(t.name+' · '+(t.walkable?'walkable':'blocked'),{'aria-pressed':String(s.brushId===t.id),disabled:s.blocked,onClick:()=>source.selectBrush(s,t.id),style:{display:'inline-flex',alignItems:'center',gap:'6px'}});if(thumbnails&&t.art)b.prepend(thumbnails.image(t.art,{size:20,alt:''}));return b;}));
  setArt.disabled=clearArt.disabled=!brush||s.blocked;
 });
 return ()=>{stop();root.remove();};
}
