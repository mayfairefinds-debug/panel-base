function invalid(message,status=400) { const error=new Error(message);error.status=status;throw error; }
import {validateSEO} from '../_shared/product-seo.mjs';
export function grams(weight) {
  if(!weight || !Number.isFinite(Number(weight.value))) return null;
  const factor={GRAMS:1,KILOGRAMS:1000,OUNCES:28.349523125,POUNDS:453.59237}[weight.unit];
  return factor ? Math.round(Number(weight.value)*factor*1000)/1000 : null;
}
const text=(value,max,label)=>{if(typeof value!=='string'||value.length>max) invalid(`${label} is too long or invalid.`);return value.trim();};
export function validateEdit(action,body,current) {
  if(action==='stock') { stockInput(body,current);return {}; }
  if(body.productUpdatedAt!==current.product.updatedAt || body.variantUpdatedAt!==current.updatedAt) invalid('This listing changed in Shopify. Refresh it before saving your edits.',409);
  if(action==='seo'){try{return{seo:validateSEO({title:body.seoTitle,description:body.seoDescription})};}catch(error){invalid(error.message);}}
  if(action==='product') {
    const title=text(body.title,300,'Title');if(!title) invalid('Add a product title.');
    const result={title,vendor:text(body.vendor,300,'Vendor'),productType:text(body.productType,300,'Product type')};
    const description=text(body.description,30000,'Description');
    // Retain Shopify rich text unchanged unless the seller actually edits the plain text.
    if(description!==current.product.description.trim()) result.descriptionHtml='<p>'+description.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll('\n','<br>')+'</p>';
    return result;
  }
  if(action==='variant') {
    if(!/^\d{1,8}(\.\d{1,2})?$/.test(String(body.price))) invalid('Enter a price with up to two decimal places.');
    const sku=text(body.sku,255,'SKU'), entered=String(body.weight || '').trim(), weight=entered.startsWith('.')?'0'+entered:entered;
    if(!/^\d+(\.\d{1,3})?$/.test(weight)||Number(weight)<0||Number(weight)>1000000) invalid('Enter a weight from 0 to 1,000,000 grams, with up to three decimals.');
    return {price:Number(body.price).toFixed(2),inventoryItem:{sku,measurement:{weight:{value:Number(weight),unit:'GRAMS'}}}};
  }
  invalid('Unknown edit.');
}
export function stockInput(body,current) {
  if(!/^[a-f0-9-]{36}$/i.test(body.requestId||'')) invalid('Refresh the editor before saving stock.');
  if(!current.inventoryItem.tracked) invalid('Enable inventory tracking in Shopify before changing stock here.');
  if(current.inventoryItem.inventoryLevels.pageInfo.hasNextPage) invalid('This item has more locations than the editor can safely load.');
  const level=current.inventoryItem.inventoryLevels.nodes.find(v=>v.location.id===body.locationId);
  if(!level||!level.location.isActive) invalid('Choose an active location already stocking this item.');
  const quantity=Number(body.quantity), expected=body.expectedQuantity;
  if(String(body.quantity).trim()===''||!Number.isSafeInteger(quantity)||quantity<0||quantity>1000000) invalid('Stock must be a whole number from 0 to 1,000,000.');
  if(!Number.isSafeInteger(expected)) invalid('Refresh to load the current stock count.');
  const actual=level.quantities.find(v=>v.name==='available')?.quantity;
  if(actual!==expected) invalid('Stock changed in Shopify, possibly from a sale. Refresh before changing the count.',409);
  return {name:'available',reason:'correction',referenceDocumentUri:`gid://mayfaire/InventoryEdit/${body.requestId}`,quantities:[{inventoryItemId:current.inventoryItem.id,locationId:level.location.id,quantity,changeFromQuantity:expected}]};
}
