import {queueConfidence,queueSection,queueApproval} from './queue-model.js';
import {createSEOPreview} from './seo-preview.js';
import { researchEvidence } from './inventory-editor.js';
import { element } from '../atoms/ui.js';
import { button, input, field } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';
import { banner, spinner } from '../atoms/overlays.js';
import {queueList} from './queue-list.js';
import {createQueueIndex} from './queue-index.js';
import {createPublicationSource} from './publication-source.js';
import {queueGain} from './queue-pricing.js';
import { keyValue } from '../display/values.js';
import { createPhotoSource } from './photo-source.js';
import { createPhotoView } from './photo-view.js';
import { readSalesPlan } from './legacy/backend/_shared/sales_plan.mjs';
import { pricingState } from './legacy/src/pricing-policy.mjs';
import { productClassifications, productClassification, marketplaceProductPlan } from './marketplace-policy.js';

/** Review drafts remain mounted/session-local; only explicit actions commit. */
export function createQueueView({ client, photoRepository, loadThumbnail, detailHost, detailFeedback, researchCost, onInspect, onInspectEnd, onChanged = () => {}, onReturn = () => {} }) {
  const root = stack([], { className: 'merchant-queue', 'aria-label': 'Queue and review' });
  const feedback = element('div', { 'aria-live': 'polite' }), list = element('div'), details = detailHost || element('div');
  details.classList.add('merchant-review');
  let identificationTab=false,section='review';const index=createQueueIndex();
  const reviewTab=button('Review',{role:'tab','aria-selected':'true',onClick:()=>switchTab('review')}),identifyTab=button('Needs identification',{role:'tab','aria-selected':'false',tabIndex:-1,onClick:()=>switchTab('identify')});
  const channelTab=button('Already in Shopify',{role:'tab','aria-selected':'false',tabIndex:-1,onClick:()=>switchTab('channels')});
  const tabs=stack([reviewTab,identifyTab,channelTab],{direction:'row',role:'tablist','aria-label':'Queue sections'});
  tabs.addEventListener('keydown',event=>{const keys=['ArrowLeft','ArrowRight','Home','End'];if(!keys.includes(event.key))return;event.preventDefault();const sections=['review','identify','channels'],position=sections.indexOf(section),next=event.key==='Home'?0:event.key==='End'?2:(position+(event.key==='ArrowRight'?1:2))%3;switchTab(sections[next]);[reviewTab,identifyTab,channelTab][next].focus();});
  const progress=element('div',{className:'merchant-publication-progress','aria-label':'Publication progress',hidden:true});
  root.append(list,feedback,progress);
  let session, requests, generation = 0, selection = 0, items = [], nextOffset = null, current, disposed = false, busy = false, visible = false,lastRead=0,pendingReview=null,listSignature='',listing=0,loadingList=false,saveCurrent,identifyingId=null;
  const drafts = new Map(),prices=new Map(),identifications=new Map(),reviewLayouts=new Map();let publicationJobs=new Map();
  const collection=queueList({onLoadMore:()=>load(true,{background:true}),fields:[{key:'title',label:'Item',type:'text'},{key:'confidence',label:'Confidence',search:row=>row.confidence==null?'':`${Math.round(row.confidence*100)}%`,format:value=>value==null?'—':`${Math.round(value*100)}%`},{key:'price',label:'Price ($)'},{key:'cost',label:'Paid ($)'},{key:'gain',label:'Gain (%)'}],onActivate:id=>requestInspect(id,'activate'),...(onInspect?{onInspect:(id,meta)=>requestInspect(id,meta.reason),onInspectEnd}:{}),renderCell:(id,key)=>{const item=items.find(i=>i.id===id),saved=priceDraft(item);if(key==='gain')return element('output',{'data-queue-gain':id,title:'(Selling price − purchase cost) ÷ purchase cost × 100; before fees. A positive purchase cost is required.'},gainLabel(saved.price,item.intake_cost_minor));if(key!=='price')return;const node=input({value:saved.price,inputMode:'decimal','aria-label':`Queue price for ${item.listing_title||item.title||'Untitled'}`,disabled:busy||publication.isActive(id)||!['ready_for_review','attention'].includes(item.status)});node.addEventListener('input',()=>{saved.price=node.value;saved.dirty=true;const output=[...list.querySelectorAll('[data-queue-gain]')].find(n=>n.dataset.queueGain===id);if(output)output.textContent=gainLabel(saved.price,item.intake_cost_minor);});return node;},renderActions:id=>{const item=items.find(i=>i.id===id);if(identificationTab)return button('Identify',{disabled:busy,'aria-label':`Identify ${item.listing_title||item.title}`,onClick:()=>requestInspect(id,'activate')});return approvalActions(item);}});
  list.append(collection);collection.querySelector('[data-collection-toolbar]').prepend(tabs);
  const publication=createPublicationSource({client,onChange:jobs=>{
   publicationJobs=new Map(jobs.map(job=>[job.id,job]));
   progress.hidden=!jobs.length;progress.replaceChildren(...jobs.map(job=>stack([element('span',{},job.title),...(['queued','preparing','publishing'].includes(job.phase)?[element('progress',{'aria-label':`Publishing ${job.title}`})]:[]),element('span',{role:'status'},job.message),...(['queued','preparing'].includes(job.phase)?[button('Cancel',{'aria-label':`Cancel publication of ${job.title}`,onClick:()=>publication.cancel(job.id)})]:[]),...(['done','error','cancelled'].includes(job.phase)?[button('Dismiss',{'aria-label':`Dismiss publication status for ${job.title}`,onClick:()=>publication.dismiss(job.id)})]:[])],{direction:'row',className:'merchant-publication-job'})));
   renderList();if(current){const form=details.querySelector('form[aria-label="Review item"]');if(form)form.querySelector('fieldset').disabled=publication.isActive(current.id)||!['ready_for_review','attention'].includes(current.status);const publish=details.querySelector('[data-approve]');if(publish)publish.disabled=publication.isActive(current.id)||!(queueApproval(current).allowed||current.status==='draft'&&queueSection(current)!=='channels');}
  },onReviewed:item=>{items=index.apply(item);prices.delete(item.id);const draft=drafts.get(item.id);if(draft){Object.assign(draft,{version:item.version,dirty:false,title:item.listing_title||item.title||'',description:item.description||'',condition:item.condition||'',price:((item.approved_price_minor||0)/100).toFixed(2)});}if(current?.id===item.id){current=item;for(const [label,key]of [['Title','title'],['Description','description'],['Condition','condition'],['Selling price ($)','price']]){const node=details.querySelector(`[aria-label="${label}"]`);if(node&&draft)node.value=draft[key];}}onChanged({item});},onPublished:(id,result)=>{const confirmed=result.item?.id===id&&result.item.workspace_id===session?.workspaceId?{...result.item,status:'published'}:null;if(confirmed)index.apply(confirmed);items=index.published(id);prices.delete(id);drafts.delete(id);if(current?.id===id){current={...current,status:'published'};details.querySelector('[data-review-status]')?.replaceChildren(keyValue('Status','published'));}notice('Marketplace publication confirmed.');renderList();onChanged(confirmed?{item:confirmed}:undefined);}});
  function requestInspect(id,reason){if(onInspect)return onInspect(id,{reason,kind:identificationTab?'identify':'review'});return identificationTab?identify(id):inspect(id);}
  function gainLabel(price,cost){const gain=queueGain(price,cost);return gain==null?'—':`${gain.toFixed(1)}%`;}
  function approveRow(id){if(busy||!session||publication.isActive(id))return;const item=items.find(item=>item.id===id);if(!item||!queueApproval(item).allowed)return;const price=prices.get(id),review=drafts.get(id);if(review?.dirty&&price?.dirty&&review.version!==price.version){notice('The row price and review use different item versions. Reopen the latest item before approval.','danger');return;}const changes=review?.dirty||price?.dirty?{...(review?.dirty?review:{}),...(price?.dirty?{price:price.price,priceAutomatic:false}:{})}:undefined;publication.approve({...item,version:review?.dirty?review.version:price?.dirty?price.version:item.version},changes);}

  function approvalActions(item){
    const active=publication.isActive(item.id),title=item.listing_title||item.title||'Untitled';
    return stack([button(active?'Approving…':queueApproval(item).label,{disabled:busy||active||!queueApproval(item).allowed,'aria-label':`Approve ${title}`,onClick:()=>approveRow(item.id)}),button('Review',{disabled:busy,'aria-label':`Review ${title}`,onClick:()=>requestInspect(item.id,'activate')}),
    ],{direction:'row',className:'merchant-queue-approval'});
  }
  function priceDraft(item){let saved=prices.get(item.id);if(!saved||!saved.dirty&&saved.version!==item.version){const pricing=pricingState(item);saved={version:item.version,price:pricing.priceMinor==null?'':(pricing.priceMinor/100).toFixed(2),dirty:false};prices.set(item.id,saved);}return saved;}
  function renderList(){
    const counts={review:0,identify:0,channels:0};for(const item of items){const key=queueSection(item);if(key)counts[key]++;}
    for(const [key,tab,label]of [['review',reviewTab,'Review'],['identify',identifyTab,'Needs identification'],['channels',channelTab,'Already in Shopify']])tab.textContent=`${label} (${counts[key]})`;
    collection.update({hasMore:nextOffset!==null,rows:items.filter(item=>queueSection(item)===section).map(item=>({id:item.id,version:item.version,status:item.status,disabled:busy||publication.isActive(item.id),approvalPhase:publicationJobs.get(item.id)?.phase,approvalMessage:publicationJobs.get(item.id)?.message,confidence:queueConfidence(item),title:item.listing_title||item.title||'Untitled',sourceLabel:section==='channels'?(item.inspection_results?.channel_reapproval?.pending?'Existing listing · approve channels only':'Existing listing · check saved status'):'',price:Number(priceDraft(item).price)||null,cost:item.intake_cost_minor==null?null:item.intake_cost_minor/100,gain:queueGain(priceDraft(item).price,item.intake_cost_minor)}))});
    if(!list.contains(collection))list.replaceChildren(collection);
  }
  function switchTab(value){if(busy)return;section=value;identificationTab=value==='identify';for(const [key,tab]of [['review',reviewTab],['identify',identifyTab],['channels',channelTab]]){tab.setAttribute('aria-selected',String(value===key));tab.tabIndex=value===key?0:-1;}collection.closePreview();renderList();}
  function identify(id){
    if(!session||busy)return;const item=items.find(row=>row.id===id);if(!item)return;selection++;current=null;identifyingId=id;photos?.disconnect();
    let saved=identifications.get(id);if(!saved){saved={version:item.version,feedback:''};identifications.set(id,saved);}else saved.version=item.version;
    const observation=input({type:'textarea',value:saved.feedback,required:true,maxLength:5000,'aria-label':'What is this item?',rows:2});observation.addEventListener('input',()=>{saved.feedback=observation.value;saved.dirty=true;});
    const form=element('form',{'aria-label':'Identify item'},[field('What is this item?',observation),button('Send back to AI',{type:'submit',disabled:!['ready_for_review','attention'].includes(item.status)})]);
    async function saveIdentification(sendBack){if(sendBack&&researchCost&&!await researchCost.confirm(id))return false;if(busy||!form.reportValidity()||!saved.feedback.trim())return false;const actor=generation;busy=true;form.querySelector('button').disabled=true;renderList();
      try{const result=await call(`/items/${id}`,{method:'PATCH',body:{version:saved.version,feedback:saved.feedback}});if(disposed||actor!==generation)return;saved.version=result.item.version;items=index.apply(result.item);onChanged({item:result.item});if(!sendBack){saved.dirty=false;notice('Identification saved.');return true;}await call(`/items/${id}/research`,{method:'POST',body:{}});researchCost?.refresh();if(disposed||actor!==generation)return;identifications.delete(id);details.replaceChildren();notice('Sent back to AI.');onChanged();return true;}
      catch(error){if(!disposed&&actor===generation)notice(`${error.message} Your identification is kept.`,'danger');return false;}
      finally{if(!disposed&&actor===generation){busy=false;form.querySelector('button').disabled=false;renderList();}}
    }
    saveCurrent=()=>saveIdentification(false);form.addEventListener('submit',event=>{event.preventDefault();saveIdentification(true);});details.replaceChildren(element('strong',{},item.listing_title||item.title),...(researchCost?[researchCost.node]:[]),form);researchCost?.inspect(id);if(!detailHost)observation.focus({preventScroll:true});
  }
  let photoView;
  const photos = photoRepository ? createPhotoSource({ repository: photoRepository, onChange: state => photoView?.update(state) }) : null;
  if (photos) photoView = createPhotoView({ source: photos });
  const call = (path, options = {}) => client.call(path, { ...session, signal: requests.signal, ...options });
  function notice(message, tone = 'info') { for(const target of [feedback,detailFeedback].filter(Boolean))target.replaceChildren(...(message ? [banner(message, { tone })] : [])); }
  async function inspect(id) {
    if (busy || !session) return;
    const selected = ++selection, actor = generation;identifyingId=null;saveCurrent=null;
    photos?.disconnect(); details.replaceChildren(spinner('Loading item review'));
    try {
      const data = await call(`/items/${id}`);
      if (disposed || actor !== generation || selected !== selection) return;
      if (!data?.item || data.item.id !== id || data.item.workspace_id !== session.workspaceId) throw new Error('Unexpected item response.');
      current = data.item;
      const pricing = pricingState(current), plan = readSalesPlan(current);
      const saved = drafts.get(id) || { version: current.version, title: current.listing_title || current.title || '', description: current.description || '', condition: current.condition || '',
        price: pricing.priceMinor === null ? '' : (pricing.priceMinor / 100).toFixed(2), priceAutomatic: pricing.mode === 'auto', weight: current.inspection_results?.weight_g || String(current.weight_grams ?? ''),
        size: current.inspection_results?.size || '', notes: current.inspection_results?.condition_notes || '', feedback: '', observations: {stamp:current.inspection_results?.stamp||'',dimensions:current.inspection_results?.dimensions||'',magnet:current.inspection_results?.magnet||''}, auctionAutomatic:current.inspection_results?.auction_pricing?.mode === 'auto'||!plan.whatnotAuctionPriceMinor, whatnotAuctionPrice:plan.whatnotAuctionPriceMinor == null ? '' : (plan.whatnotAuctionPriceMinor/100).toFixed(2) };
      drafts.set(id, saved);
      let layout=reviewLayouts.get(id);if(!layout){layout={};reviewLayouts.set(id,layout);}
      const disclosure=(key,label)=>{const node=element('details',{open:layout[key]===true,className:'merchant-review-section'},element('summary',{},label));node.addEventListener('toggle',()=>layout[key]=node.open);return node;};
      const notes=disclosure('notes','Private notes & AI feedback'),publishing=disclosure('publishing','Publishing options'),checks=disclosure('checks','Observed tests & markings'),search=disclosure('seo','Search listing preview');
      const seoPreview=createSEOPreview({initial:data.seoVersion===current.version?data.seo:null,getDraft:()=>({version:saved.version,review:{...saved}}),load:async snapshot=>{const result=await call(`/items/${id}/seo-preview`,{method:'POST',body:snapshot});if(result.itemId!==id||result.version!==snapshot.version||!result.readOnly)throw Error('Unexpected SEO preview response.');return result.seo;},isCurrent:()=>!disposed&&actor===generation&&selected===selection});search.append(seoPreview);
      const form = element('form', { 'aria-label': 'Review item' });
      const fieldset = element('fieldset', { disabled: publication.isActive(id)||!['ready_for_review', 'attention'].includes(current.status) });
      const kind=element('select',{'aria-label':'Product classification'},Object.entries(productClassifications).map(([value,label])=>element('option',{value},label)));
      kind.value=saved.classification??productClassification(current);kind.addEventListener('change',()=>{saved.classification=kind.value;saved.dirty=true;});fieldset.append(field('Product classification',kind));
      const marketplacePlan=marketplaceProductPlan(saved.marketplacePlan??current.inspection_results?.marketplace_plan??{});
      const useRules=input({type:'checkbox',checked:marketplacePlan.destinations===undefined,'aria-label':'Use marketplace publishing rules'});
      const overrides=input({value:marketplacePlan.destinations?.join(', ')||'',disabled:useRules.checked,'aria-label':'Marketplace destinations',placeholder:'shopify, etsy'});
      const updateDestinations=()=>{saved.marketplacePlan=useRules.checked?{}:{destinations:overrides.value.split(',').map(v=>v.trim()).filter(Boolean)};overrides.disabled=useRules.checked;saved.dirty=true;};
      useRules.addEventListener('change',updateDestinations);overrides.addEventListener('input',updateDestinations);
      publishing.append(field('Use marketplace publishing rules',useRules),field('Marketplace destinations',overrides,{hint:'Override with connector IDs separated by commas. Each destination must be supported, connected and enabled.'}));
      const definitions = [['title', 'Title'], ['price', 'Selling price ($)'], ['condition', 'Condition'], ['weight', 'Measured grams'], ['size', 'Size'], ['description', 'Description'], ['notes', 'Private markings or notes'], ['feedback', 'Feedback for another AI pass']];
      for (const [key, label] of definitions) {
        const node = input({ type: ['description', 'notes', 'feedback'].includes(key) ? 'textarea' : 'text', value: saved[key], 'aria-label': label,
          maxLength: key === 'description' ? 30000 : key === 'notes' || key === 'feedback' ? 5000 : key === 'title' ? 300 : 500, rows: key === 'description' ? 3 : 2 });
        node.addEventListener('input', () => { saved[key] = node.value; saved.dirty = true; if (key === 'price') saved.priceAutomatic = false;if(['title','description'].includes(key))seoPreview.sourceChanged(); }); const wrapper=field(label,node);wrapper.dataset.reviewField=key;(['notes','feedback'].includes(key)?notes:fieldset).append(wrapper);
      }
      const destination = element('select', {'aria-label':'Publish to'});
      const choices = [['account','Account publishing defaults'],['online_store','Shopify Online Store'],['whatnot','Whatnot through Shopify'],['both','Online Store and Whatnot']];
      const chosen = saved.publishingDefaults === true ? 'account' : saved.destinations ? saved.destinations : plan.destinationsExplicit ? plan.destinations : null;
      // Preserve additional connected Shopify destinations without silently removing them.
      const selectedChoice = Array.isArray(chosen) ? chosen.some(key=>!['online_store','whatnot'].includes(key)) ? 'saved' : chosen.length===2 ? 'both' : chosen[0] : 'account';
      if(selectedChoice==='saved')choices.push(['saved','Saved Shopify destinations']);
      for(const [value,label] of choices)destination.append(element('option',{value,selected:value===selectedChoice},label));
      destination.addEventListener('change',()=>{saved.dirty=true;if(destination.value==='account'){delete saved.destinations;saved.publishingDefaults=true;}else{saved.publishingDefaults=false;saved.destinations=destination.value==='both'?['online_store','whatnot']:destination.value==='saved'?plan.destinations:[destination.value];}});
      publishing.append(field('Publish to',destination),element('p',{},'Whatnot publishing uses the connected Shopify sales channel. Buy It Now uses the selling price above; publication checks connected destinations and measured weight.'));
      const auctionMode=element('select',{'aria-label':'Auction start mode'},[element('option',{value:'auto',selected:saved.auctionAutomatic},'Automatic estimate'),element('option',{value:'manual',selected:!saved.auctionAutomatic},'Manual start')]);
      const auctionStart=input({value:saved.whatnotAuctionPrice,inputMode:'decimal','aria-label':'Whatnot auction start ($)',disabled:saved.auctionAutomatic});
      auctionMode.addEventListener('change',()=>{saved.auctionAutomatic=auctionMode.value==='auto';auctionStart.disabled=saved.auctionAutomatic;saved.dirty=true;});
      auctionStart.addEventListener('input',()=>{saved.whatnotAuctionPrice=auctionStart.value;saved.dirty=true;});
      publishing.append(field('Auction start mode',auctionMode),field('Whatnot auction start ($)',auctionStart));
      for(const [key,label] of [['stamp','Jewelry stamps / hallmarks'],['dimensions','Measured dimensions']]){
        const node=input({value:saved.observations[key],maxLength:300,'aria-label':label});node.addEventListener('input',()=>{saved.observations[key]=node.value;saved.dirty=true;});checks.append(field(label,node));
      }
      const magnet=element('select',{'aria-label':'Magnet test'});
      for(const [value,label]of [['','Not recorded'],['Not tested','Not tested'],['Attracted','Attracted'],['Slight attraction','Slight attraction'],['Not attracted','Not attracted']])magnet.append(element('option',{value,selected:saved.observations.magnet===value},label));
      magnet.addEventListener('change',()=>{saved.observations.magnet=magnet.value;saved.dirty=true;});checks.append(field('Magnet test',magnet),element('p',{},'Record observed results only. A stamp or magnet result alone does not establish metal purity. Save review keeps these facts; Send back to AI requests a new valuation.'));
      const save = button('Save review', { type: 'submit', variant: 'primary' });
      const research = button('Send back to AI', { onClick: () => commit(true) });
      const automatic = button('Use AI price', { onClick: () => { saved.priceAutomatic = true; saved.price = current.suggested_price_minor == null ? '' : (current.suggested_price_minor/100).toFixed(2); saved.dirty = true; form.querySelector('input[aria-label="Selling price ($)"]').value = saved.price; } });
      const returnItem = button('Return to intake', { onClick: () => onReturn(data) });
      fieldset.append(search,notes,publishing,checks,stack([save, automatic, research, returnItem], { direction: 'row',className:'merchant-review-actions' }));
      form.append(fieldset);
      form.addEventListener('invalid',event=>{for(let parent=event.target.parentElement;parent&&parent!==form;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;},true);
      function validateReview(){for(const control of form.querySelectorAll('input,textarea,select'))if(!control.checkValidity()){for(let parent=control.parentElement;parent&&parent!==form;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;}return form.reportValidity();}
      async function commit(sendBack = false) {
        if (busy || !validateReview()) return false;
        if(sendBack&&researchCost&&!await researchCost.confirm(id))return false;
        busy = true;renderList(); fieldset.disabled = true;
        for (const control of list.querySelectorAll('select')) control.disabled = true;
        try {
          const result = await call(`/items/${id}`, { method: 'PATCH', body: { ...saved } });
          if (disposed || actor !== generation) return;
          saved.version = result.item.version;
          if (sendBack) {await call(`/items/${id}/research`, { method: 'POST', body: {} });researchCost?.refresh();}
          if (disposed || actor !== generation) return;
          drafts.delete(id);prices.delete(id);items=index.apply(result.item);renderList(); notice(sendBack ? 'Sent back to AI.' : 'Review saved.'); onChanged(sendBack?undefined:{item:result.item});
          busy = false; await inspect(id);return true;
        } catch (error) {
          if (!disposed && actor === generation) notice(`${error.message} Your review edits are kept.`, 'danger');return false;
        } finally { if (!disposed && actor === generation) { busy = false;renderList(); fieldset.disabled = false; for (const control of list.querySelectorAll('select')) control.disabled = false; } }
      }
      saveCurrent=()=>commit(false);
      form.addEventListener('submit', event => { event.preventDefault(); commit(); });
      const publish=button(queueSection(current)==='channels'?'Approve channels':current.status==='attention'?'Approve manually & publish':'Approve & publish',{'data-approve':'',disabled:publication.isActive(id)||!(queueApproval(current).allowed||current.status==='draft'&&queueSection(current)!=='channels'),onClick:()=>{if(busy||publication.isActive(id)||!validateReview())return;const price=prices.get(id);if(saved.dirty&&price?.dirty&&saved.version!==price.version){notice('The row price and review use different item versions. Reopen the latest item before approval.','danger');return;}const changes=saved.dirty||price?.dirty?{...(saved.dirty?saved:{}),...(price?.dirty?{price:price.price,priceAutomatic:false}:{})}:undefined;publication.approve({...current,version:saved.dirty?saved.version:price?.dirty?price.version:current.version},changes);}});

      const suggested = current.suggested_price_minor === null ? 'Unavailable' : `$${(current.suggested_price_minor / 100).toFixed(2)}`;
      const evidence=disclosure('research','Research & comparisons');
      evidence.append(element('p',{},current.research_summary||'Research has not supplied a summary.'),researchEvidence(data.research),...(current.recommended_tests?.length?[element('p',{},`Recommended checks: ${current.recommended_tests.join(', ')}`)]:[]));
      researchCost?.inspect(id);details.replaceChildren(...(researchCost?[researchCost.node]:[]),stack([element('div',{'data-review-status':''},keyValue('Status',current.status)),keyValue('AI suggested price',suggested)],{direction:'row',className:'merchant-review-summary'}),
        ...(current.status==='attention'?[element('p',{className:'merchant-review-warning'},'Research incomplete. A saved manual price allows approval without another AI run.')]:[]),publish,form,evidence,...(photoView?[photoView]:[]));

      if (current.version !== saved.version) notice('This item changed since your draft. Your edits are kept; refresh/reopen after recording your changes before saving.', 'warning');
      photos?.connect({ ...session, itemId: id });
    } catch (error) { if (!disposed && actor === generation && selected === selection) details.replaceChildren(banner(error.message, { tone: 'danger' })); }
  }
  async function load(append = false,{background=false}={}) {
    if (!session || disposed || busy || items.some(item=>publication.isActive(item.id)) || background&&collection.previewOpen() || append && nextOffset === null) return false;
    const actor = generation,read=listing+1, offset = append ? nextOffset : 0;
    if(loadingList)return false;listing=read;loadingList=true;
    try {
      const data = await call(`/items?view=queue&offset=${offset}`,{cache:background?'default':'reload'});
      if (disposed || actor !== generation || read!==listing || background&&collection.previewOpen()) return;
      if(data.hasMore&&(!Number.isSafeInteger(data.offset)||data.offset<=offset||!data.items?.length))throw Error('Queue paging did not advance.');
      if (!Array.isArray(data.items) || data.items.length > 50 || data.items.some(item => item.workspace_id !== session.workspaceId || typeof item.id !== 'string')) throw new Error('Queue data failed validation.');
      const previousOffset=nextOffset;lastRead=Date.now();items=index.page(data.items,{append}); nextOffset = data.hasMore ? data.offset : null;
      const nextSignature=JSON.stringify(items);if(nextSignature!==listSignature||previousOffset!==nextOffset){listSignature=nextSignature;renderList();}
      const changed = current && items.find(item => item.id === current.id);
      if (changed && changed.version !== current.version && !drafts.get(current.id)?.dirty) inspect(current.id);
    } catch (error) { if (!disposed && actor === generation&&read===listing) {if(items.length){notice('Queue could not refresh. Showing the last loaded items.','warning');}else{current = null;photos?.disconnect();collection.update({rows:[]});details.replaceChildren();list.replaceChildren(banner(error.message,{tone:'danger'}));}if(!append)feedback.append(button('Retry queue',{onClick:()=>load()}));}if(append)throw error; }
    finally { if (!disposed && actor === generation&&read===listing)loadingList=false; }
    return true;
  }
  function disconnect() { generation++;loadingList=false;pendingReview=null;listSignature=''; publication.disconnect(); selection++; requests?.abort();  session = null;index.clear();saveCurrent=null;identifyingId=null; items = [];nextOffset=null; current = null; drafts.clear();prices.clear();identifications.clear();reviewLayouts.clear();collection.update({rows:[],reset:true,hasMore:false}); busy = false; photos?.disconnect();
    list.replaceChildren(element('p', {}, 'Sign in and choose your workspace to open the queue.')); details.replaceChildren(); notice(''); }
  root.connect = value => { disconnect(); session = { ...value };publication.connect(value); requests = new AbortController();lastRead=0;if(visible)load();root.setVisible(visible); };
  root.setVisible = value => {const was=visible;visible=value;if(visible&&!was&&session&&pendingReview){const id=pendingReview;pendingReview=null;requestInspect(id,'activate');}if(!visible&&was)collection.closePreview();else if(visible&&!was&&session&&Date.now()-lastRead>30000)load(false,{background:true});};
  root.refresh=()=>{lastRead=0;if(visible)return load();};
  root.applyItem=item=>{
    if(!session||item.workspace_id!==session.workspaceId||publication.isActive(item.id))return;
    items=index.apply(item);
    if(!collection.previewOpen())renderList();
    if(current?.id===item.id&&current.version!==item.version&&!drafts.get(item.id)?.dirty&&visible)inspect(item.id);
  };
  root.removeItem=id=>{items=index.remove(id);if(!collection.previewOpen())renderList();};
  root.activeResearchIds=()=>items.filter(item=>['queued','identifying','researching','preparing_listing'].includes(item.status)).map(item=>item.id);
  root.revalidate=()=>{if(visible&&session&&Date.now()-lastRead>30000&&!root.contains(document.activeElement)&&!collection.previewOpen())return load(false,{background:true});};
  root.disconnect = disconnect;
  Object.defineProperty(root,'currentItem',{get:()=>current?{...current}:identifyingId?{...items.find(item=>item.id===identifyingId)}:null});
  root.detailView=details;
  root.showItem=(id,{kind='review'}={})=>kind==='identify'?identify(id):inspect(id);
  Object.defineProperty(root,'isDirty',{get:()=>identifyingId?!!identifications.get(identifyingId)?.dirty:!!current&&!!drafts.get(current.id)?.dirty});
  root.saveEdits=()=>saveCurrent?.()??Promise.resolve(true);
  Object.defineProperty(root,'isBusy',{get:()=>busy});
  root.showPending=()=>{if(!session||!pendingReview)return;const id=pendingReview;pendingReview=null;return requestInspect(id,'activate');};
  root.openItem = (id,{defer=false}={})=>{if(!visible||defer){pendingReview=id;return;}return requestInspect(id,'activate');};
  root.dispose = () => { disconnect(); disposed = true; publication.dispose();collection.dispose();photos?.dispose(); photoView?.dispose(); root.replaceChildren(); };
  disconnect(); return root;
}
