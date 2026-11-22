import {itemThumbnail} from './item-thumbnail.js';
import {element} from '../atoms/ui.js';
import {button,input,select,field} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';
import {banner,emptyState} from '../atoms/overlays.js';
import {itemCollection} from '../components/item-collection.js';
import {inventoryView,inventoryTitle,inInventoryStage,sortInventory} from './legacy/src/inventory-view.mjs';
const labels={title:'Item',sku:'SKU',status:'Status',quantity:'Quantity',price:'Price',cost:'Paid each',weight:'Weight',size:'Size',category:'Category',location:'Storage',age:'Age'};
const dollars=(value,currency)=>value==null?'Unknown':new Intl.NumberFormat(undefined,{style:'currency',currency:currency||'USD'}).format(value/100);
export function createCatalogView({source,editor,photoView,client,loadThumbnail,onInspect,onInspectEnd,onDragStart,onDragEnd,showTargets=()=>[],onAddToShow=()=>{}}){
 let lastRows='',state=source.state,session,settings,controller,generation=0,view=inventoryView(),columns=['status','quantity','price','cost','weight','location'];
 const feedback=element('div',{'aria-live':'polite'}),warnings=element('div'),tools=element('div');
 const refresh=button('Refresh inventory',{onClick:()=>{if(!editor?.isDirty||confirm('Discard unsaved inventory edits and refresh?')){editor?.clearEdits();source.refresh();}}});
 const localMore=button('Load more saved items',{onClick:()=>source.more()}),storeMore=button('Load more Shopify variants',{onClick:()=>source.moreStore()});
 const saveView=button('Save my inventory view',{onClick:async()=>{
  if(!settings||!session)return;const actor=generation;saveView.disabled=true;const snapshot=collection.snapshot(),sort=snapshot.sort;view={...view,search:snapshot.terms.length===1&&snapshot.terms[0].key===null?snapshot.terms[0].value:''};if(['title','price','quantity'].includes(sort))view={...view,sort};
  try{const latest=await client.call('/preferences',{...session,signal:controller.signal});if(actor!==generation)return;const result=await client.call('/preferences',{...session,signal:controller.signal,method:'PUT',body:{...latest.preferences,inventory:{...latest.preferences.inventory,view,columns}}});if(actor!==generation)return;settings=result.preferences;feedback.replaceChildren(banner('Inventory view saved for your account.'));}
  catch(error){if(actor===generation)feedback.replaceChildren(banner(error.message,{tone:'danger'}));}finally{if(actor===generation)saveView.disabled=false;}
 }});
 async function inspect(id){const item=state.items.find(i=>i.id===id);if(item){if(onInspect)return onInspect(item,{reason:'activate'});await editor?.inspect(item);}}
 function actions(id){const targets=showTargets();const picker=select([{value:'',label:'Choose a show'},...targets.map(s=>({value:s.id,label:s.name}))],{label:`Show for ${inventoryTitle(state.items.find(i=>i.id===id)||{})}`});return stack([picker,button('Add to show',{disabled:!targets.length,onClick:()=>{try{if(!picker.value)throw Error('Choose a show first.');onAddToShow(id,picker.value);feedback.replaceChildren(banner('Item added to the show running order.'));}catch(error){feedback.replaceChildren(banner(error.message,{tone:'danger'}));}}})],{direction:'row'});}
 function card(id){const item=state.items.find(i=>i.id===id),thumbnail=itemThumbnail(item,loadThumbnail),root=stack([thumbnail,element('strong',{},inventoryTitle(item)),element('span',{},dollars(item.approved_price_minor??item.suggested_price_minor,item.currency_code))]);root.dispose=thumbnail.dispose;return root;}
 const collection=itemCollection({label:'loaded inventory',onActivate:inspect,onDragStart,onDragEnd,renderCard:card,...(onInspect?{onInspect:(id,meta)=>{const item=state.items.find(i=>i.id===id);if(item)onInspect(item,meta);},onInspectEnd}:{renderPreview:card}),renderActions:actions});
 const root=stack([collection,stack([refresh,localMore,storeMore],{direction:'row'}),feedback,warnings,tools,...(!onInspect&&editor?[editor]:[]),...(!onInspect&&photoView?[photoView]:[])],{className:'merchant-catalog'});
 function controls(){
  const details=element('details',{open:!!tools.querySelector('details')?.open},element('summary',{},'Inventory view settings'));
  const choose=(key,label,options)=>{const control=select(options,{value:view[key],label,onChange:()=>{view={...view,[key]:control.value};render();}});details.append(field(label,control));};
  choose('stage','Inventory stage',[{value:'approved',label:'Approved inventory'},{value:'unfinished',label:'Unfinished'},{value:'all',label:'All items'}]);
  choose('status','Inventory status',['all','published','draft','review','working','attention','audit','links']);
  choose('location','Storage location filter',[{value:'all',label:'All locations'},{value:'none',label:'Not assigned'},...[...new Set(state.items.map(i=>i.location_bin).filter(Boolean))].sort()]);
  choose('sort','Sort inventory',['newest','oldest','title','price','quantity']);
  for(const[key,label]of Object.entries(labels).filter(([key])=>!['title','sku'].includes(key))){const check=input({type:'checkbox',checked:columns.includes(key),'aria-label':`Show ${label}`});check.addEventListener('change',()=>{columns=check.checked?[...columns,key]:columns.filter(k=>k!==key);render();});details.append(field(label,check));}
  details.append(element('small',{},'Saves columns, defaults and a single plain search tag. Multiple tags, header direction and image mode stay in this session.'),saveView);tools.replaceChildren(details);
 }
 function render(){
  refresh.disabled=state.phase==='disconnected'||state.phase==='loading';localMore.hidden=state.nextOffset==null;storeMore.hidden=!state.storeMore;localMore.disabled=storeMore.disabled=state.phase==='loading';tools.hidden=collection.hidden=state.phase==='disconnected';saveView.disabled=!session||!settings;root.setAttribute('aria-busy',String(state.phase==='loading'));
  const items=sortInventory(state.items.filter(i=>inInventoryStage(i,view.stage)&&(view.status==='all'||(view.status==='review'?i.status==='ready_for_review':view.status==='draft'?['draft','store_draft'].includes(i.status):view.status==='working'?['queued','identifying','researching','preparing_listing'].includes(i.status):view.status==='audit'?i.inspection_results?.listing_audit?.status==='review':view.status==='links'?!!i.shopify_sync_warning:i.status===view.status))&&(view.location==='all'||(view.location==='none'?!i.location_bin:i.location_bin===view.location))),view.sort);
  const fields=['title','sku',...columns].map(key=>({key,label:labels[key],...(key==='price'||key==='cost'?{format:(value,row)=>dollars(value,row.currency),search:row=>dollars(row[key],row.currency)}:{})}));
  const rows=items.map(i=>({id:i.id,title:inventoryTitle(i),sku:i.sku,status:i.status,quantity:i.storeLink?(i.shopify_available_quantity??null):i.status==='published'?null:i.quantity,price:i.approved_price_minor??i.suggested_price_minor,cost:i.intake_cost_minor,currency:i.currency_code,weight:i.inspection_results?.weight_g||i.weight_grams||null,size:i.inspection_results?.size||null,category:i.product_type||i.category||null,location:i.location_bin||'Not assigned',age:i.created_at?Math.max(0,Math.floor((Date.now()-Date.parse(i.created_at))/86400000)):null,version:i.version,thumbnail:i.main_image_url}));
  const signature=JSON.stringify([fields.map(f=>[f.key,f.label]),rows]);if(signature!==lastRows){lastRows=signature;collection.update({fields,rows});}warnings.replaceChildren(...(state.extraPages?[banner('Extra pages loaded. Refresh inventory manually to update stock; refresh returns to the first page.')]:[]),...(state.warnings||[]).map(w=>banner(w,{tone:'warning'})),...(state.phase==='disconnected'?[emptyState({title:'Choose your workspace',description:'Sign in to load inventory.'})]:[]));
 }
 root.update=next=>{state=next;controls();render();};let lastTargets='';root.refreshTargets=()=>{const next=JSON.stringify(showTargets());if(next!==lastTargets){lastTargets=next;collection.refresh();}};
 root.connect=async value=>{generation++;controller?.abort();session={...value};controller=new AbortController();settings=null;view=inventoryView();columns=['status','quantity','price','cost','weight','location'];lastRows='';collection.update({reset:true});controls();const actor=generation;
  try{const result=await client.call('/preferences',{...session,signal:controller.signal});if(actor!==generation)return;settings=result.preferences;view=inventoryView(settings.inventory.view);columns=settings.inventory.columns.filter(k=>labels[k]&&!['title','sku'].includes(k));controls();render();if(view.search)collection.restoreTerms([{key:null,value:view.search}]);}catch(error){if(actor===generation)feedback.replaceChildren(banner(error.message,{tone:'warning'}));}
 };
 root.disconnect=()=>{generation++;controller?.abort();session=settings=null;feedback.replaceChildren();tools.replaceChildren();lastRows='';collection.update({rows:[],reset:true});};
 root.previewOpen=()=>collection.previewOpen();
 root.setVisible=visible=>{if(!visible)collection.closePreview();};
 root.dispose=()=>{root.disconnect();collection.dispose();};controls();root.update(state);return root;
}
