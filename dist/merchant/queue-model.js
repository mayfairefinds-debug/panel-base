/** Use recorded AI identification/pricing scores, never fixed audit/test metadata. */
export function queueConfidence(item){
 const fields=['identification_evidence','suggested_price','completed_sale_price','active_asking_price','original_retail_price'];
 const rows=(Array.isArray(item?.research_results)?item.research_results:[]).filter(row=>fields.includes(row.field_name)&&row.confidence!==null&&row.confidence!==undefined&&Number.isFinite(Number(row.confidence))&&Number(row.confidence)>=0&&Number(row.confidence)<=1);
 rows.sort((a,b)=>((Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0))||fields.indexOf(a.field_name)-fields.indexOf(b.field_name));
 return rows.length?Number(rows[0].confidence):null;
}
export function needsIdentification(item){return /^unidentified(?: item)?$/i.test(String(item?.listing_title||item?.title||'').trim());}

/** Existing listings are channel/status work, never new-item approvals. */
export function queueSection(item){
 if(['published','archived'].includes(item.status))return null;
 if(item.shopify_product_gid||item.shopify_variant_gid||item.inspection_results?.channel_reapproval?.pending)return 'channels';
 return needsIdentification(item)?'identify':'review';
}
export function queueApproval(item){
 if(queueSection(item)==='channels')return {label:'Approve channels',allowed:item.inspection_results?.channel_reapproval?.pending===true};
 return {label:item.status==='attention'?'Approve manually':'Approve',allowed:['ready_for_review','attention'].includes(item.status)};
}
