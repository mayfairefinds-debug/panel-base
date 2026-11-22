import { element } from '../atoms/ui.js';
import { input,field,button,select } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';
import { banner,spinner } from '../atoms/overlays.js';
import { keyValue } from '../display/values.js';
import { inventoryDraft,inventoryPatch } from './legacy/src/inventory-edit.mjs';
import { recordNames,recordChanges } from './legacy/src/pricing-records.mjs';
import {productSEO} from '../core/product-seo.js';
import {listingDisclaimer} from './legacy/backend/_shared/listing-evidence.mjs';

const working=['queued','identifying','researching','preparing_listing','archived'];
const pretty=value=>value==null?'Unknown':typeof value==='object'?JSON.stringify(value,null,2):String(value);
export function researchEvidence(research=[]) {
  const body=stack([]);
  for(const result of research){
    const section=element('details',{},[element('summary',{},result.field_name.replaceAll('_',' ')),element('p',{},pretty(result.suggested_value)),element('p',{},result.rationale||'')]);
    for(const source of result.research_sources||result.sources||[]){
      let url;try{url=new URL(source.source_url);if(!['https:','http:'].includes(url.protocol))continue;}catch{continue;}
      section.append(element('p',{},[element('a',{href:url.href,target:'_blank',rel:'noopener noreferrer'},source.source_title||url.hostname),document.createTextNode(source.observed_price_minor==null?' · price unknown':` · ${source.currency_code||'USD'} ${(source.observed_price_minor/100).toFixed(2)}`)]));
    }
    body.append(section);
  }
  if(!research.length)body.append(element('p',{},'No research evidence recorded.'));
  return body;
}

/** Application editor: explicit source-specific commits and optimistic versions. */
export function createInventoryEditor({client,onSaved=()=>{},onStoreSaved=()=>{},onRepaired=()=>{},onReview=()=>{},onInspect=()=>{}}) {
  const dirtyForms=new Set(),saveForms=new Map();
  const root=stack([],{ 'aria-label':'Inventory editor' });
  let session,controller,generation=0,selection=0,selected,current,busy=false,dirty=false,disposed=false;
  const call=(path,options={})=>client.call(path,{...session,signal:controller.signal,...options});
  const connector=(operation,input)=>call('/connectors/shopify',{method:'POST',body:{operation,input}});
  function reset(){generation++;selection++;controller?.abort();session=null;selected=current=null;busy=dirty=false;dirtyForms.clear();saveForms.clear();root.replaceChildren();}
  async function inspect(item,{force=false}={}) {
    if(!session||disposed||busy)return false;
    if(selected?.id===item?.id&&!force)return true;
    if(dirty&&!confirm('Discard unsaved inventory edits?'))return false;
    dirty=false;dirtyForms.clear();saveForms.clear();selected=item;current=null;const actor=generation,revision=++selection;
    root.replaceChildren();onInspect(item?.localId||(!item?.storeOnly?item?.id:null));if(!item)return true;
    root.append(spinner('Loading inventory details'));
    try {
      const store=item.storeVariantId?await connector('get',{variantId:item.storeVariantId}).catch(error=>({error:error.message})):null;
      if(actor!==generation||revision!==selection||disposed)return false;
      const local=item.localId?await call(`/items/${item.localId}`,{cache:force?'reload':'default'}):null;
      if(actor!==generation||revision!==selection||disposed)return false;
      if(local&&(local.item?.id!==item.localId||local.item.workspace_id!==session.workspaceId))throw Error('Unexpected inventory response.');
      current=local?.item;
      const notice=element('div',{'aria-live':'polite'}),body=stack([]);
      root.replaceChildren(stack([button('Refresh item',{onClick:()=>inspect(item,{force:true})}),button('Open full review & pricing',{disabled:!current,onClick:()=>{if(!current)return;if(!dirty)onReview(current.id);else notice.replaceChildren(banner('Save or discard your edits before opening review.'));}})],{direction:'row'}),notice,body);
      if(store?.error)body.append(banner(`${store.error} Saved details remain available; live price and stock are unverified.`,{tone:'warning'}));
      const message=(text,tone='info')=>notice.replaceChildren(banner(text,{tone}));
      async function commit(action) {
        if(busy)return;busy=true;const disabled=[...root.querySelectorAll('fieldset')].map(f=>[f,f.disabled]);disabled.forEach(([f])=>f.disabled=true);root.querySelectorAll('button').forEach(b=>b.disabled=true);
        try{const result=await action();if(actor!==generation||revision!==selection)return;dirty=dirtyForms.size>0;message(result?.warning||'Changes confirmed.',result?.warning?'warning':'info');return true;}
        catch(error){if(actor===generation&&revision===selection)message(`${error.message} Your edits are kept. Refresh before retrying if the outcome is uncertain.`, 'danger');return false;}
        finally{if(actor===generation&&revision===selection){busy=false;disabled.forEach(([f,value])=>f.disabled=value);root.querySelectorAll('button').forEach(b=>b.disabled=false);}}
      }
      function form(title,definitions,save,label='Apply changes') {
        const controls={},fieldset=element('fieldset',{},element('legend',{},title));
        for(const [key,name,value,attrs={}] of definitions){const node=input({value:pretty(value)==='Unknown'?'':String(value??''), 'aria-label':name,...attrs});controls[key]=node;node.addEventListener('input',()=>{dirtyForms.add(fieldset);dirty=true;});const wrapper=field(name,node);wrapper.dataset.inventoryField=key;fieldset.append(wrapper);}
        const node=element('form',{'aria-label':title},fieldset);fieldset.append(button(label,{type:'submit',variant:'primary'}));
        const apply=()=>node.reportValidity()?commit(async()=>{const result=await save(Object.fromEntries(Object.entries(controls).map(([key,node])=>[key,node.value])));dirtyForms.delete(fieldset);return result;}):Promise.resolve(false);
        saveForms.set(fieldset,apply);node.addEventListener('submit',e=>{e.preventDefault();apply();});
        body.append(node);return fieldset;
      }
      if(current){
        body.append(keyValue('Status',current.status),keyValue('Version',current.version),keyValue('Source','Private intake facts · this workspace'));
        const baseline=inventoryDraft(current);
        const definitions=[['weight','Measured grams',baseline.weight,{required:true}],['size','Size',baseline.size,{maxLength:100}],['location','Storage location',baseline.location,{maxLength:120}],['cost','Purchase cost',baseline.cost,{type:'number',min:0,step:'0.01',required:true}],['notes','Private condition notes',baseline.notes,{type:'textarea',maxLength:5000}]];
        if(current.status!=='published')definitions.unshift(['title','Item title',current.listing_title||current.title,{required:true,maxLength:300}],['description','Item description',current.description,{type:'textarea',maxLength:5000}]);
        const facts=form('Private inventory details',definitions,async values=>{
          const patch=inventoryPatch(values,baseline);
          if(current.status!=='published'&&(values.title!==(current.listing_title||current.title)||values.description!==(current.description||'')))patch.localListing={title:values.title,description:values.description};
          const result=await call(`/items/${current.id}/readiness`,{method:'PATCH',body:{version:current.version,...patch}});
          if(actor!==generation||revision!==selection)return;current=result.item;Object.assign(baseline,values);onSaved(current);
        },'Apply private details');facts.disabled=working.includes(current.status);
        form('Move storage location',[['location','New storage location',current.location_bin,{maxLength:120}]],async values=>{
          const result=await call(`/items/${current.id}/location`,{method:'PATCH',body:{version:current.version,location:values.location}});
          if(actor!==generation||revision!==selection)return;current=result.item;onSaved(current);
        },'Apply location').disabled=working.includes(current.status)&&current.status!=='queued';
        const evidence=element('details',{},[element('summary',{},'AI research and comparison evidence'),researchEvidence(local.research)]);body.append(evidence);
        const history=stack([]),loadHistory=button('Load pricing history',{onClick:()=>readHistory()});body.append(loadHistory,history);
        let records=[],offset=0;
        async function readHistory(){
          loadHistory.disabled=true;
          try{const data=await call(`/items/${current.id}/pricing-records?offset=${offset}`);if(actor!==generation||revision!==selection)return;
            records.push(...data.records);offset+=data.records.length;history.replaceChildren(element('p',{},'Immutable snapshots. Tracking started is a baseline, not a reconstructed past event. Stock changes are not recorded sales.'),...(data.warnings||[]).map(w=>banner(w,{tone:'warning'})));
            records.forEach((record,index)=>{
              const detail=element('details',{},[element('summary',{},`${recordNames[record.event_type]||record.event_type} · ${record.captured_at} · v${record.item_version}`)]);
              const changes=recordChanges(record,records[index+1]);if(changes.length)for(const change of changes)detail.append(keyValue(change.key,`${pretty(change.before)} → ${pretty(change.after)}`));
              detail.append(element('pre',{},JSON.stringify(record.snapshot,null,2)));
              const evidenceButton=button('Load archived research',{onClick:async()=>{
                evidenceButton.disabled=true;try{const full=await call(`/items/${current.id}/pricing-records/${record.id}`);if(actor!==generation||revision!==selection)return;detail.append(researchEvidence(full.record.research||[]));evidenceButton.remove();}catch(error){if(actor===generation&&revision===selection){message(error.message,'danger');evidenceButton.disabled=false;}}
              }});detail.append(evidenceButton);history.append(detail);
            });loadHistory.hidden=!data.hasMore;loadHistory.textContent='Load more pricing history';
          }catch(error){if(actor===generation&&revision===selection)message(error.message,'danger');}
          finally{if(actor===generation&&revision===selection)loadHistory.disabled=false;}
        }
      }
      if(store?.variant){
        let variant=store.variant;const shop=store.shop;
        body.append(keyValue('Live catalog source',`Shopify · ${shop?.name||''}`));
        const tokens=()=>({variantId:variant.id,productUpdatedAt:variant.product.updatedAt,variantUpdatedAt:variant.updatedAt});
        const editTokens={product:tokens(),seo:tokens(),variant:tokens()};
        const update=async(operation,values)=>{const result=await connector(operation,{...editTokens[operation],...values});if(actor!==generation||revision!==selection)return;variant=result.variant||variant;editTokens[operation]=tokens();onStoreSaved(variant,result.shop?.currencyCode);return result.warnings?.length?{warning:result.warnings.join(' ')}:null;};
        const productFields=form('Shopify product details',[['title','Store product title',variant.product.title,{required:true,maxLength:300}],['description','Store description',variant.product.description,{type:'textarea',maxLength:30000}],['vendor','Vendor',variant.product.vendor,{maxLength:300}],['productType','Product type',variant.product.productType,{maxLength:300}]],v=>update('product',v),'Apply product details to Shopify');
        if(Object.hasOwn(variant.product,'seo')){
          const seoFields=form('Shopify search listing',[['seoTitle','Search title',variant.product.seo?.title||'',{required:true,maxLength:70}],['seoDescription','Search description',variant.product.seo?.description||'',{type:'textarea',rows:3,required:true,maxLength:160}]],v=>update('seo',v),'Apply SEO to Shopify');
          const seoStatus=element('p',{role:'status'},'Existing search text is kept. Suggestions use the saved Shopify title and description.');
          const suggest=button('Suggest SEO from saved description',{onClick:()=>{
            if(dirtyForms.has(productFields)){seoStatus.textContent='Apply the product description changes first, then request SEO suggestions.';return;}
            if(dirtyForms.has(seoFields)){seoStatus.textContent='Your SEO draft is kept. Save it or clear edits before requesting another suggestion.';return;}
            const draft=productSEO({...variant.product,descriptionSuffix:listingDisclaimer});seoFields.querySelector('[aria-label="Search title"]').value=draft.title;seoFields.querySelector('[aria-label="Search description"]').value=draft.description;editTokens.seo=tokens();dirtyForms.add(seoFields);dirty=true;seoStatus.textContent='Suggested draft only. Review it, then Apply SEO to Shopify.';
          }});seoFields.append(suggest,seoStatus);
        }else body.append(element('p',{},'SEO editing will be available after the Shopify connector update is deployed.'));
        const weights={GRAMS:1,KILOGRAMS:1000,OUNCES:28.349523125,POUNDS:453.59237},weight=variant.inventoryItem.measurement?.weight;
        form('Shopify variant',[['price','Store price',variant.price,{type:'number',min:0,step:'0.01',required:true}],['sku','Store SKU',variant.sku,{maxLength:255}],['weight','Store weight in grams',weight?Math.round(weight.value*weights[weight.unit]*1000)/1000:'',{required:true}]],v=>update('variant',v),'Apply variant to Shopify');
        const levels=variant.inventoryItem.inventoryLevels;
        if(!variant.inventoryItem.tracked)body.append(element('p',{},'Stock is not tracked in Shopify.'));
        else if(levels.pageInfo.hasNextPage)body.append(banner('Too many locations to safely edit stock here. Use Shopify.'));
        else for(const level of levels.nodes.filter(l=>l.location.isActive)){
          const original=level.quantities.find(q=>q.name==='available')?.quantity;if(!Number.isSafeInteger(original))continue;
          let expected=original,requestId=crypto.randomUUID(),attemptedQuantity;
          form(`Stock · ${level.location.name}`,[['quantity',`Available stock at ${level.location.name}`,original,{type:'number',min:0,max:1000000,step:1,required:true}]],async values=>{
            if(attemptedQuantity!==undefined&&attemptedQuantity!==values.quantity)requestId=crypto.randomUUID();attemptedQuantity=values.quantity;
            const result=await connector('stock',{variantId:variant.id,locationId:level.location.id,quantity:values.quantity,expectedQuantity:expected,requestId});
            if(actor!==generation||revision!==selection)return;
            variant=result.variant;onStoreSaved(variant,result.shop?.currencyCode);expected=variant.inventoryItem.inventoryLevels.nodes.find(l=>l.location.id===level.location.id)?.quantities.find(q=>q.name==='available')?.quantity;requestId=crypto.randomUUID();attemptedQuantity=undefined;
          },'Apply stock correction to Shopify');
        }
      }
      if(current?.status==='published'&&(!item.storeVariantId||item.storeMatch==='sku'))body.append(button('Check and repair Shopify link',{onClick:()=>commit(async()=>{const result=await connector('repair',{itemId:current.id});onRepaired();return {warning:result.message+' Refresh this item to see the current link.'};})}));
    }catch(error){if(actor===generation&&revision===selection)root.replaceChildren(banner(error.message,{tone:'danger'}),button('Retry item',{onClick:()=>inspect(item,{force:true})}));}
    return true;
  }
  root.saveEdits=async()=>{if(busy)return false;for(const form of [...dirtyForms])if(!await saveForms.get(form)?.())return false;return !dirty;};
  Object.defineProperty(root,'isDirty',{get:()=>dirty});Object.defineProperty(root,'isBusy',{get:()=>busy});root.clearEdits=()=>{dirty=false;dirtyForms.clear();selected=null;current=null;selection++;root.replaceChildren();onInspect(null);};root.inspect=inspect;root.connect=value=>{reset();session={...value};controller=new AbortController();};root.disconnect=reset;root.dispose=()=>{reset();disposed=true;};
  return root;
}
