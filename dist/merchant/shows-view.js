import {itemThumbnail} from './item-thumbnail.js';
import {element} from '../atoms/ui.js';
import {button,input,select,field} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';
import {banner,emptyState,spinner} from '../atoms/overlays.js';
import {showPreferences} from './legacy/src/show-plan.mjs';
import {preparedSessions,placePreparedItem,reorderSession,movePreparedItem,combineSessions,nextSessionId,whatnotShowLink,showOfferCleared} from './legacy/src/show-preparations.mjs';
import {completeLineups} from './legacy/src/inventory-lineups.mjs';
import {money} from './legacy/domain.mjs';
import {localSchedule} from './legacy/src/local-schedule.mjs';
import {changeShowChannel,runningOrderCsv,planForWhatnotShow} from './show-tools.js';

export function createShowsView({source,onInspect=()=>{},onOpenInventory=()=>{},loadThumbnail,resolveDrop=()=>null}){
 const feedback=element('div',{'aria-live':'polite'}),notice=element('div',{'aria-live':'polite'}),body=element('div'),status=element('output',{'aria-live':'polite'});
 const reload=button('Reload saved shows',{onClick:()=>{if((!source.state.dirty&&!drafts.size)||confirm('Discard unsaved show changes and reload?')){drafts.clear();source.reload();}}});
 const save=button('Save show',{variant:'primary',onClick:async()=>{if(drafts.size)return message('Apply the edited fields before saving the show.');await source.save();}});
 const refresh=button('Refresh show inventory',{onClick:()=>source.refreshInventory()});
 const root=stack([stack([button('Open inventory',{onClick:onOpenInventory}),reload,refresh,save],{direction:'row'}),status,feedback,notice,body],{className:'merchant-shows','aria-label':'Shows workspace'});
 let expiryTimer;const imageResources=[],expandedPricing=new Set();
 let state=source.state,selected='',category='all',dragged=null,lastConfig,lastItems,lastPhase,drafts=new Map(),disposed=false;
 function message(text,tone='info'){notice.replaceChildren(...(text?[banner(text,{tone})]:[]));}
 function attempt(fn){try{fn();message('');}catch(error){message(error.message,'danger');}}
 function change(config){source.edit(config);}
 function prepAction(fn){attempt(()=>change(changeShowChannel(state.config,fn)));}
 function patch(id,values){prepAction(prep=>({...prep,sessions:prep.sessions.map(s=>s.id===id?{...s,...values}:s)}));}
 function download(text,name,type){const url=URL.createObjectURL(new Blob([text],{type})),a=element('a',{href:url,download:name});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function trackSelect(node,key,value){node.addEventListener('change',()=>{if(node.value===value)drafts.delete(key);else drafts.set(key,node.value);root.update(state);});return node;}
 function editControl(key,label,value,attrs={}){const node=input({value:drafts.get(key)??String(value??''),'aria-label':label,...attrs});node.addEventListener('input',()=>{if(node.value===String(value??''))drafts.delete(key);else drafts.set(key,node.value);status.textContent='Edited fields · Apply changes to save them';});return node;}
 function render(){
  const previousPricing=body.querySelector('[data-show-pricing]');
  if(previousPricing){if(previousPricing.open)expandedPricing.add(previousPricing.dataset.showPricing);else expandedPricing.delete(previousPricing.dataset.showPricing);}
  for(const release of imageResources.splice(0))release();
  if(state.phase==='disconnected'){selected='';drafts.clear();lastConfig=lastItems=null;body.replaceChildren(emptyState({title:'Choose your workspace',description:'Sign in to open your saved shows.'}));return;}
  if(state.phase!=='ready'){body.replaceChildren(state.phase==='loading'?spinner('Loading saved shows'):emptyState({title:'Shows could not load',description:'Use Reload saved shows to try again.'}));return;}
  const focus=document.activeElement?.getAttribute('aria-label'),caret=document.activeElement?.selectionStart;
  const config=state.config,prep=config.preparations,sessions=preparedSessions(state.items,config);
  const rowKeys=new Set(prep.sessions.flatMap(s=>s.itemIds.map(id=>`row.${s.id}.${id}`)));
  const sessionIds=new Set(prep.sessions.map(s=>s.id));
  for(const key of drafts.keys()){
   if(key.startsWith('row.')&&!rowKeys.has(key))drafts.delete(key);
   if(!key.startsWith('row.')&&!key.startsWith('policy.')&&!key.startsWith('new.')&&!sessionIds.has(key.split('.')[0]))drafts.delete(key);
   const range=key.match(/^policy\.range\.(\d+)\./);if(range&&Number(range[1])>=config.pricing.ranges.length)drafts.delete(key);
  }
  for(const id of expandedPricing)if(!prep.sessions.some(s=>s.id===id))expandedPricing.delete(id);
  if(!sessions.some(s=>s.id===selected))selected=nextSessionId(prep.sessions,config.channel);
  const active=sessions.find(s=>s.id===selected),byId=new Map(state.items.map(i=>[i.id,i]));
  const channel=select([{value:'whatnot',label:'Whatnot'},{value:'ebay',label:'eBay planning'}],{label:'Show channel',value:config.channel,onChange:()=>{selected='';change({...config,channel:channel.value});}});
  const newName=editControl('new.name','New show name','',{required:true,maxLength:100});
  const create=element('form',{'aria-label':'Create show'},[field('New show name',newName),button('Create show',{type:'submit',disabled:prep.sessions.length>=20})]);
  create.addEventListener('submit',event=>{event.preventDefault();if(!create.reportValidity())return;attempt(()=>{
   if(!newName.value.trim())throw Error('Enter a show name.');
   if(prep.sessions.length>=20)throw Error('You can prepare up to twenty shows.');
   const id='show-'+crypto.randomUUID();selected=id;drafts.delete('new.name');
   change({...config,preparations:{...prep,sessions:[...prep.sessions,{id,name:newName.value.trim(),channel:config.channel,date:'',time:'',startMinor:100,pricingMode:'auto',allocationMode:'manual',itemIds:[],itemStarts:{}}]}});
  });});
  const names=stack([element('h2',{},'Shows'),field('Channel',channel),...(config.channel==='whatnot'?[element('p',{},'Choose Set up running order on an available Whatnot show above. Create the event in Whatnot first.')]:[create]),...sessions.map(s=>button(`${s.name} · ${s.itemIds.length} items${s.date?' · '+s.date:''}`,{'aria-pressed':s.id===selected,onClick:()=>{selected=s.id;category='all';render();}})),button('Auto-group inventory',{disabled:config.channel==='whatnot'||state.inventoryLoading||!state.items.length||!!state.warnings.length,onClick:()=>attempt(()=>change({...config,preparations:completeLineups(state.items,config)}))})],{className:'merchant-show-names'});
  const panes=element('div',{className:'merchant-show-panes'},names);
  if(!active){panes.append(emptyState({title:config.channel==='whatnot'?'Choose an available Whatnot show':'Create or choose a show',description:config.channel==='whatnot'?'Use Set up running order above, then add items from Inventory.':'Arrange your inventory into a saved running order.'}));body.replaceChildren(panes);return;}
  const order=stack([element('h2',{},`${active.name} · running order`)],{className:'merchant-show-order'});
  if(active.whatnotShowId)order.append(element('p',{className:'merchant-muted'},'Saved running order for your selected Whatnot show. Changes here stay in this workspace.'));
  const schedule=localSchedule(active.date,active.time);
  if(['past','invalid'].includes(schedule.status))order.append(banner('Update this local show date/time before marking it ready.',{tone:'warning'}));
  const ready=active.rows.filter(r=>!r.checks.blockers.length&&!r.checks.weightNeeded&&showOfferCleared(active,r.id)).length;
  order.append(element('p',{},`${ready} of ${active.rows.length} items ready · ${state.inventoryLoading?'refreshing stock':`${state.items.length} inventory items loaded`}`));
  const details=element('details',{'data-show-pricing':active.id,open:expandedPricing.has(active.id)},element('summary',{},'Pricing assumptions & automatic grouping'));
  const basics=element('div',{className:'merchant-show-settings'});
  const defs=[['name','Show name',active.name,{required:true,maxLength:100}],['date','Show date',active.date,{type:'date'}],['time','Show time',active.time,{type:'time'}],['link','Whatnot show link',active.showLink,{type:'url',maxLength:500}],['target','Target products',config.target,{type:'number',min:5,max:200,step:1}],['seconds','Seconds per item',config.seconds,{type:'number',min:30,max:60,step:15}],['start','Default manual start ($)',active.startMinor/100,{type:'number',min:0.01,max:100000,step:'0.01'}]];
  const controls={};const form=element('form',{'aria-label':'Show details'});
  for(const [key,label,value,attrs]of defs){controls[key]=editControl(`${active.id}.${key}`,label,value,attrs);basics.append(field(label,controls[key]));}
  const mode=select([{value:'auction',label:'Auction running order'},{value:'on_demand',label:'On demand / Buy It Now'}],{label:'Show mode',value:drafts.get(active.id+'.mode')??active.mode});trackSelect(mode,active.id+'.mode',active.mode);basics.append(field('Show mode',mode));
  const priceMode=select([{value:'auto',label:'Automatic estimates'},{value:'manual',label:'Manual show start'}],{label:'Show pricing mode',value:drafts.get(active.id+'.pricingMode')??active.pricingMode});trackSelect(priceMode,active.id+'.pricingMode',active.pricingMode);basics.append(field('Show pricing mode',priceMode));form.append(basics,details);
  const policyFields=[['startPercent','Start percentage',1,5,100],['minimumProfitMinor','Minimum contribution ($)',100,0.01,10000],['marginPercent','Minimum margin (%)',1,0,50],['commissionPercent','Commission estimate (%)',1,0,30],['processingPercent','Processing estimate (%)',1,0,10],['fixedFeeMinor','Fixed fee ($)',100,0,10],['packingMinor','Packing allowance ($)',100,0,1000],['buyerExtrasMinor','Buyer shipping and tax allowance ($)',100,0,1000]];
  const pricing={};for(const[key,label,scale,min,max]of policyFields){pricing[key]=editControl(`policy.${key}`,label,config.pricing[key]/scale,{type:'number',min,max,step:scale===100?'0.01':'0.1',required:true});details.append(field(label,pricing[key]));}
  const tiers=editControl('policy.tiers','Allowed starts ($), comma separated',config.pricing.tiers.map(n=>(n/100).toFixed(2)).join(', '),{required:true});details.append(field('Allowed starts ($), comma separated',tiers));
  const method=select([{value:'percentage',label:'Percentage'},{value:'ranges',label:'Price ranges'}],{label:'Starting-price method',value:drafts.get('policy.mode')??config.pricing.mode});trackSelect(method,'policy.mode',config.pricing.mode);details.append(field('Starting-price method',method));
  const ranges=config.pricing.ranges.map((range,i)=>{const max=editControl(`policy.range.${i}.max`,`Range ${i+1} maximum listing price ($)`,range.maxPriceMinor/100,{type:'number',min:0.01,max:1000000,step:'0.01',required:true}),start=editControl(`policy.range.${i}.start`,`Range ${i+1} auction start ($)`,range.startMinor/100,{type:'number',min:0.01,max:1000000,step:'0.01',required:true});details.append(stack([field(`Range ${i+1} maximum listing price ($)`,max),field(`Range ${i+1} auction start ($)`,start)]));return {max,start};});
  form.append(element('p',{},'Fees and contribution are planning estimates. Applying these rules does not change Shopify or auction listings.'),button('Apply show details',{type:'submit',variant:'primary'}));
  form.addEventListener('invalid',()=>{details.open=true;},true);
  form.addEventListener('submit',event=>{event.preventDefault();if(!form.reportValidity())return;attempt(()=>{
   if(!controls.name.value.trim())throw Error('Enter a show name.');
   if(controls.link.value&&!whatnotShowLink(controls.link.value))throw Error('Use a complete HTTPS Whatnot show link.');
   if(![30,45,60].includes(Number(controls.seconds.value)))throw Error('Use 30, 45 or 60 seconds per item.');
   const nextRules={...config.pricing,mode:method.value,tiers:tiers.value.split(',').map(v=>money(v.trim(),'Allowed start')),ranges:ranges.map(r=>({maxPriceMinor:money(r.max.value,'Range limit'),startMinor:money(r.start.value,'Range start')}))};
   if(!nextRules.tiers.length||nextRules.tiers.length>40||nextRules.tiers.some(n=>n<=0||n>100000000))throw Error('Use up to forty positive starting-price tiers.');
   if(nextRules.ranges.some(r=>r.startMinor<=0||r.startMinor>r.maxPriceMinor)||new Set(nextRules.ranges.map(r=>r.maxPriceMinor)).size!==nextRules.ranges.length)throw Error('Use unique positive range limits and starts no higher than their limit.');
   for(const[key,,,]of policyFields){const scale=policyFields.find(f=>f[0]===key)[2];nextRules[key]=Number(pricing[key].value)*scale;}
   const next={...config,target:Number(controls.target.value),seconds:Number(controls.seconds.value),pricing:nextRules,preparations:{...prep,sessions:prep.sessions.map(s=>s.id===active.id?{...s,name:controls.name.value.trim(),nameAutomatic:false,date:controls.date.value,time:controls.time.value,showLink:controls.link.value,startMinor:money(controls.start.value,'Default start'),pricingMode:priceMode.value,mode:mode.value,...(s.date!==controls.date.value||s.time!==controls.time.value?{cleared:{}}:{})}:s)}};
   source.edit(next);for(const key of [...drafts.keys()])if(key.startsWith(active.id+'.')||key.startsWith('policy.'))drafts.delete(key);render();
  });});details.append(button('Add price range',{disabled:config.pricing.ranges.length>=20,onClick:()=>attempt(()=>{const last=config.pricing.ranges.at(-1);change({...config,pricing:{...config.pricing,ranges:[...config.pricing.ranges,{maxPriceMinor:(last?.maxPriceMinor||0)+5000,startMinor:last?.startMinor||500}]}});})}),button('Remove last price range',{disabled:!config.pricing.ranges.length,onClick:()=>attempt(()=>change({...config,pricing:{...config.pricing,ranges:config.pricing.ranges.slice(0,-1)}}))}));order.append(form);
  const merge=select([{value:'',label:'Choose another show'},...sessions.filter(s=>s.id!==active.id).map(s=>({value:s.id,label:s.name}))],{label:'Show to combine'});
  order.append(stack([field('Show to combine',merge),button('Combine shows',{onClick:()=>prepAction(p=>combineSessions(p,active.id,merge.value))}),button('Download running order CSV',{onClick:()=>attempt(()=>download(runningOrderCsv(active),active.id+'-running-order.csv','text/csv;charset=utf-8'))}),button('Copy show caption',{disabled:!active.showLink,onClick:async()=>{try{await navigator.clipboard.writeText([`Join me on Whatnot for ${active.name}!`,[active.date,active.time&&`${active.time} local time`].filter(Boolean).join(' '),active.showLink].filter(Boolean).join('\n'));message('Show caption copied.');}catch{message('Clipboard access failed.','danger');}}})],{direction:'row'}));
  const cats=[...new Set(active.rows.map(r=>prep.categories[r.id]||r.item?.product_type||r.item?.category||'Uncategorized'))];
  const filter=select([{value:'all',label:'All categories'},...cats],{label:'Show category filter',value:category,onChange:()=>{category=filter.value;render();}});order.append(field('Show category filter',filter));
  const list=element('ol',{'aria-label':'Show running order',className:'merchant-show-list',tabIndex:0});
  const drop=(event,before=null)=>{event.preventDefault();event.stopPropagation();const id=dragged||resolveDrop(event);dragged=null;if(category==='all'&&byId.has(id))prepAction(p=>placePreparedItem(p,id,active.id,before));};
  list.addEventListener('dragover',e=>{if(category==='all')e.preventDefault();});list.addEventListener('drop',e=>drop(e));
  for(const row of active.rows.filter(r=>category==='all'||(prep.categories[r.id]||r.item?.product_type||r.item?.category||'Uncategorized')===category)){
   const {id,item,checks,startMinor}=row,index=active.itemIds.indexOf(id),title=item?.listing_title||item?.title||'Unavailable item',problems=[...checks.blockers,...(checks.weightNeeded?['Measured weight needed']:[])];
   const li=element('li',{className:'merchant-show-row'});li.addEventListener('dragover',e=>{if(category==='all'){e.preventDefault();e.stopPropagation();}});li.addEventListener('drop',e=>drop(e,id));
   const grip=button('↕',{'aria-label':`Drag ${title} to reorder`,draggable:category==='all',disabled:category!=='all'});grip.addEventListener('dragstart',e=>{dragged=id;e.dataTransfer.setData('application/x-right2inv-item',id);});grip.addEventListener('dragend',()=>dragged=null);
   const price=editControl(`row.${active.id}.${id}`,`Planned start for ${title}`,startMinor==null?'':(startMinor/100).toFixed(2),{inputMode:'decimal',required:true});const priceForm=element('form',{'aria-label':`Start for ${title}`},[field('Planned start ($)',price),button('Apply start',{type:'submit'})]);
   priceForm.addEventListener('submit',e=>{e.preventDefault();if(!priceForm.reportValidity())return;attempt(()=>{const n=money(price.value,'Planned start');if(n<=0||n>10000000)throw Error('Use a planned start from $0.01 to $100,000.');drafts.delete(`row.${active.id}.${id}`);patch(active.id,{itemStarts:{...active.itemStarts,[id]:n}});});});
   const target=select(sessions.map(s=>({value:s.id,label:s.name})),{value:active.id,label:`Move ${title} to show`,onChange:()=>prepAction(p=>movePreparedItem(p,id,target.value))});
   const clear=input({type:'checkbox',checked:showOfferCleared(active,id),'aria-label':`Competing offers checked for ${title}`,disabled:['sold','fixed'].includes(active.outcomes?.[id])});clear.addEventListener('change',()=>{const cleared={...active.cleared};if(clear.checked)cleared[id]=Date.now();else delete cleared[id];patch(active.id,{cleared});});
   const outcome=select([{value:'',label:'No outcome'},{value:'sold',label:'Sold — reconcile store stock'},{value:'rerun',label:'Run again'},{value:'fixed',label:'Move to fixed price'}],{label:`Outcome for ${title}`,value:active.outcomes?.[id]||'',onChange:()=>{const cleared={...active.cleared};delete cleared[id];patch(active.id,{outcomes:{...active.outcomes,[id]:outcome.value},cleared});}});
   const preview=item?itemThumbnail(item,loadThumbnail):element('span',{},'Unavailable item');if(preview.dispose)imageResources.push(preview.dispose);
   if(item)preview.style.setProperty('--item-thumbnail-height','84px');
   li.append(preview,element('small',{},item?.approved_price_minor==null?'Listing price unknown':new Intl.NumberFormat(undefined,{style:'currency',currency:item.currency_code||'USD'}).format(item.approved_price_minor/100)),stack([grip,button('↑',{'aria-label':`Move ${title} up`,disabled:index===0||category!=='all',onClick:()=>prepAction(p=>reorderSession(p,active.id,id,-1))}),button('↓',{'aria-label':`Move ${title} down`,disabled:index===active.itemIds.length-1||category!=='all',onClick:()=>prepAction(p=>reorderSession(p,active.id,id,1))}),button(title,{onClick:()=>onInspect(item||{id})})],{direction:'row'}),element('p',{},problems.join(' · ')||'Item checks complete'),priceForm,field('Move to show',target),button('Remove from show',{onClick:()=>prepAction(p=>movePreparedItem(p,id,''))}),...(active.channel==='whatnot'?[field('I checked this item is off sale elsewhere and still in stock (expires in four hours)',clear)]:[]),field('After-show planning outcome',outcome));
   list.append(li);
  }
  list.setAttribute('aria-description','Drop an inventory item here to add it.');
  list.style.minHeight='70px';
  if(!active.rows.length)order.append(element('p',{className:'merchant-muted'},'This show is empty. Open Inventory to add items, or drag an inventory image into the running order below.'));
  order.append(list);
  panes.append(order);body.replaceChildren(panes,element('p',{className:'merchant-muted'},'Add items from the Inventory panel using images, a row action or drag and drop. Stock is shared, not reserved. Outcome notes do not record sales or adjust stock.'));
  if(focus){const node=[...root.querySelectorAll('[aria-label]')].find(n=>n.getAttribute('aria-label')===focus);node?.focus({preventScroll:true});if(typeof caret==='number'&&node?.setSelectionRange)try{node.setSelectionRange(caret,caret);}catch{}}
 }
 root.update=next=>{state=next;save.disabled=state.phase!=='ready'||state.saving;reload.disabled=state.phase==='disconnected'||state.saving;refresh.disabled=state.phase==='disconnected'||state.inventoryLoading;
  status.textContent=state.saving?'Saving show…':drafts.size?'Edited fields · Apply changes to save them':state.dirty?'Unsaved show changes':state.saved?'Show saved to your account. Not sent to Whatnot.':state.phase==='ready'?'Account show plans loaded':'';
  feedback.replaceChildren(...(state.error?[banner(state.error,{tone:'danger'})]:[]),...(state.warnings||[]).map(w=>banner(w,{tone:'warning'})));
  if(state.config!==lastConfig||state.items!==lastItems||state.phase!==lastPhase){lastConfig=state.config;lastItems=state.items;lastPhase=state.phase;render();}
 };
 root.openWhatnotShow=show=>{if(state.phase!=='ready')throw Error('Wait for your saved shows to load.');const next=planForWhatnotShow(state.config,show);selected=next.id;category='all';source.edit(next.config);render();};
 root.targets=()=>state.phase==='ready'?state.config.preparations.sessions.map(s=>({id:s.id,name:s.name})):[];
 root.addItem=(id,targetId)=>{if(state.phase!=='ready'||!state.items.some(i=>i.id===id))throw Error('Load this inventory item before adding it.');const target=state.config.preparations.sessions.find(s=>s.id===targetId);if(!target)throw Error('Choose an existing show.');selected=targetId;source.edit(changeShowChannel({...state.config,channel:target.channel},prep=>placePreparedItem(prep,id,targetId)));};
 root.setVisible=visible=>{clearInterval(expiryTimer);if(visible&&!disposed)expiryTimer=setInterval(()=>{if(state.phase==='ready'&&!document.hidden)render();},60000);};
 root.disconnect=()=>{clearInterval(expiryTimer);for(const release of imageResources.splice(0))release();drafts.clear();expandedPricing.clear();selected='';category='all';message('');};root.dispose=()=>{disposed=true;root.disconnect();root.replaceChildren();};root.update(state);return root;
}
