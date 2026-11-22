import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateEdit,stockInput,grams} from '../supabase/functions/shopify-inventory/validation.mjs';
const variant={id:'gid://shopify/ProductVariant/1',updatedAt:'variant-time',product:{id:'gid://shopify/Product/1',updatedAt:'product-time',description:'Rich text'},inventoryItem:{id:'gid://shopify/InventoryItem/1',tracked:true,inventoryLevels:{pageInfo:{hasNextPage:false},nodes:[{location:{id:'gid://shopify/Location/1',isActive:true},quantities:[{name:'available',quantity:2}]}]}}};
const base={productUpdatedAt:'product-time',variantUpdatedAt:'variant-time'};
test('stock edits protect sales with expected quantity and never disable comparison',()=>{
 const body={locationId:'gid://shopify/Location/1',quantity:'0',expectedQuantity:2,requestId:'11111111-1111-4111-8111-111111111111'};
 const result=stockInput(body,variant);assert.equal(result.quantities[0].changeFromQuantity,2);assert.equal(result.quantities[0].quantity,0);assert.equal(result.ignoreCompareQuantity,undefined);
 for(const quantity of ['','1.5','-1','1000001'])assert.throws(()=>stockInput({...body,quantity},variant));
 assert.throws(()=>stockInput({...body,expectedQuantity:3},variant),/Stock changed/);
 assert.throws(()=>stockInput({...body,locationId:'other'},variant),/active location/);
 assert.throws(()=>stockInput(body,{...variant,inventoryItem:{...variant.inventoryItem,tracked:false}}),/tracking/);
});
test('listing edits reject stale data, preserve untouched rich text and keep fractional grams',()=>{
 assert.throws(()=>validateEdit('variant',{...base,variantUpdatedAt:'old'},variant),/changed/);
 const product=validateEdit('product',{...base,title:'Ring',vendor:'Store',productType:'Rings',description:'Rich text'},variant);assert.equal(product.descriptionHtml,undefined);
 assert.equal(validateEdit('product',{...base,title:'Ring',vendor:'Store',productType:'Rings',description:'<script>new</script>'},variant).descriptionHtml,'<p>&lt;script&gt;new&lt;/script&gt;</p>');
 const edit=validateEdit('variant',{...base,price:'25.10',sku:'R-1',weight:'.25'},variant);assert.equal(edit.inventoryItem.measurement.weight.value,.25);assert.equal(edit.price,'25.10');
 assert.equal(grams({value:.001,unit:'KILOGRAMS'}),1);assert.equal(grams({value:1,unit:'OUNCES'}),28.35);
});
