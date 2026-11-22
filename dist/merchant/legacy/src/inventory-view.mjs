export const inventorySorts=['newest','oldest','title','price','quantity'];
export function inventoryView(raw={}) {
 return {stage:['approved','unfinished','all'].includes(raw.stage)?raw.stage:['review','working','attention'].includes(raw.status)?'unfinished':['audit','links'].includes(raw.status)?'all':'approved',search:typeof raw.search==='string'?raw.search.slice(0,300):'',status:['all','draft','review','audit','links','working','published','attention'].includes(raw.status)?raw.status:'all',location:typeof raw.location==='string'?raw.location.slice(0,120):'all',sort:inventorySorts.includes(raw.sort)?raw.sort:'newest'};
}
export function sortInventory(rows,sort) {
 return [...rows].sort((a,b)=>{
  if(sort==='title')return String(a.listing_title||a.title||'').localeCompare(String(b.listing_title||b.title||''))||a.id.localeCompare(b.id);
  if(sort==='price'||sort==='quantity'){
    if(sort==='price'&&a.currency_code!==b.currency_code)return String(a.currency_code).localeCompare(String(b.currency_code));
    const key=sort==='price'?'approved_price_minor':'quantity',av=a[key],bv=b[key];
    if(av==null||bv==null)return av==null&&bv==null?a.id.localeCompare(b.id):av==null?1:-1;
    return Number(av)-Number(bv)||a.id.localeCompare(b.id);
  }
  return (sort==='oldest'?1:-1)*(String(a.created_at||'').localeCompare(String(b.created_at||'')))||a.id.localeCompare(b.id);
 });
}

export function inInventoryStage(item,stage='approved') {
 const approved=['published','draft'].includes(item.status);
 return item.status!=='archived'&&(stage==='all'||(stage==='unfinished'?!approved:approved));
}
export function inventoryTitle(item) {
 const title=item.listing_title||item.title||'';
 if(title.trim()&&!/^unidentified item$/i.test(title.trim()))return title;
 return item.inspection_results?.item_type?`${item.inspection_results.item_type}: AI review incomplete`:'Awaiting identification';
}
