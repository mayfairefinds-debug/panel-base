const list=value=>Array.isArray(value)?value:[];
export function unifyInventory(localItems,storeVariants,currency='USD',{allowSkuMatch=true}={}) {
  const variants=list(storeVariants).filter(v=>v?.id&&v.product?.status!=='ARCHIVED');
  const local=list(localItems),byVariant=new Map(variants.map(v=>[v.id,v])),used=new Set();
  const counts=rows=>{const result=new Map();for(const r of rows){const sku=r.sku?.trim();if(sku)result.set(sku,(result.get(sku)||0)+1);}return result;};
  const localSkus=counts(local),storeSkus=counts(variants);
  function decorate(item,v,match) {
    const price=v&&Number.isFinite(Number(v.price))?Math.round(Number(v.price)*100):null;
    return {...item,localId:item?.id||null,id:item?.id||`shopify:${v.id}`,storeVariantId:v?.id||item?.shopify_variant_gid||null,
      storeProductId:v?.product?.id||item?.shopify_product_gid||null,storeOnly:!item,storeMatch:match,
      listing_title:v?.product?.title||item?.listing_title||item?.title,title:v?.product?.title||item?.title,
      variant_title:v?.title!=='Default Title'?v?.title:'',sku:v?.sku||item?.sku||'',currency_code:v?currency:item?.currency_code||currency,
      status:item?.status||(v?.product?.status==='ACTIVE'?'published':v?'store_draft':'queued'),
      approved_price_minor:price??item?.approved_price_minor??null,intake_cost_minor:item?.intake_cost_minor??null,
      quantity:v?v.inventoryQuantity:item?.quantity,shopify_available_quantity:v?v.inventoryQuantity:item?.shopify_available_quantity,
      shopify_sync_warning:match==='variant'?null:match==='sku'?'Store reference matches; the saved link needs repair.':item?.shopify_sync_warning,
      main_image_url:v?.product?.featuredImage?.url||item?.main_image_url,inspection_results:item?.inspection_results||{},
      storeLink:!!v,
    };
  }
  const rows=local.map(item=>{
    let v=byVariant.get(item.shopify_variant_gid),match=v?'variant':null;
    const sku=item.sku?.trim();
    if(allowSkuMatch&&!v&&sku&&localSkus.get(sku)===1&&storeSkus.get(sku)===1){v=variants.find(v=>v.sku?.trim()===sku);match='sku';}
    if(v&&used.has(v.id)){v=null;match=null;}
    if(v)used.add(v.id);
    return decorate(item,v,match);
  });
  for(const v of variants)if(!used.has(v.id))rows.push(decorate(null,v,'variant'));
  return rows;
}
export async function loadUnifiedInventory(api,{fast=false,onProgress}={}) {
 let localRows=[],storeRows=[],currency='USD';const photoJobs=[],warnings=[];
 const snapshot=()=>({items:unifyInventory(localRows,storeRows,currency),warnings:[...warnings]});
 const progress=()=>onProgress?.(snapshot());
 const options=extra=>fast?{...extra,signal:AbortSignal.timeout(15000)}:extra;
 async function app(){let more=true;while(more){
  const offset=localRows.length,r=await api(`/organizer?offset=${offset}${fast?'&fast=1':''}`,options());
  if(r.hasMore&&!r.items.length)throw Error('Inventory paging did not advance.');
  localRows.push(...r.items);more=r.hasMore;warnings.push(...(r.warnings||[]));progress();
  if(fast&&r.items.some(item=>!item.main_image_url&&item.inventory_photos?.length))photoJobs.push(api(`/organizer?offset=${offset}&fast=1&photos=1`,options()).then(hydrated=>{
   const photos=new Map(hydrated.items.map(item=>[item.id,item.main_image_url]));
   localRows=localRows.map(item=>photos.get(item.id)?{...item,main_image_url:photos.get(item.id)}:item);progress();
  }).catch(()=>{}));
 }}
 async function store(){let after=null;const seen=new Set();do{
  const r=await api('/shopify-inventory',options({method:'POST',body:{action:'list',after}}));
  storeRows.push(...r.items);currency=r.shop?.currencyCode||currency;progress();
  if(!r.pageInfo?.hasNextPage)break;after=r.pageInfo.endCursor;
  if(!after||seen.has(after))throw Error('Store paging did not advance. Refresh inventory.');seen.add(after);
 }while(true);}
 const [a,s]=await Promise.allSettled([app(),store()]);
 if(a.status==='rejected'&&s.status==='rejected'&&!localRows.length&&!storeRows.length)throw Error('Inventory could not load. Refresh to try again.');
 if(a.status==='rejected')warnings.push('Some saved item details could not load.');
 if(s.status==='rejected')warnings.push('The store link is unavailable; saved items are shown.');
 await Promise.allSettled(photoJobs);return snapshot();
}
