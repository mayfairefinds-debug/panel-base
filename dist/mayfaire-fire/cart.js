// Anonymous page-owned selection. Shopify remains authoritative for stock/payment.
export function createUniqueCart({limit=20}={}) {
  const pieces=new Map();let revision=0;
  const snapshot=()=>[...pieces.values()].map(piece=>structuredClone(piece));
  return Object.freeze({
    get revision(){return revision;},get size(){return pieces.size;},snapshot,
    has:productId=>pieces.has(productId),
    add(product,variant){
      if(pieces.has(product.id))return false;
      if(pieces.size>=limit)throw Error(`Choose up to ${limit} pieces per checkout.`);
      if(variant?.availableForSale!==true||variant.requiresShipping!==true)throw Error('This piece is not available to add.');
      if(!/^gid:\/\/shopify\/Product\/[0-9]+$/.test(product.id)||!/^gid:\/\/shopify\/ProductVariant\/[0-9]+$/.test(variant.id))throw Error('The piece could not be identified.');
      const money=variant.price;if(!money||!/^\d+(?:\.\d+)?$/.test(money.amount)||!Number.isFinite(Number(money.amount))||!/^[A-Z]{3}$/.test(money.currencyCode))throw Error('The price is unavailable.');
      if(pieces.size&&snapshot()[0].price.currencyCode!==money.currencyCode)throw Error('These pieces cannot share a checkout currency.');
      pieces.set(product.id,{productId:product.id,variantId:variant.id,title:String(product.title),price:{...money},image:product.images?.nodes?.[0]||null});revision++;return true;
    },
    remove(productId){if(pieces.delete(productId)){revision++;return true;}return false;},
    clear(){if(pieces.size){pieces.clear();revision++;}},
  });
}
export function formatPrice(money){
  if(!money||!/^\d+(?:\.\d+)?$/.test(String(money.amount))||!Number.isFinite(Number(money.amount))||!/^[A-Z]{3}$/.test(money.currencyCode))return 'Price unavailable';
  return new Intl.NumberFormat(undefined,{style:'currency',currency:money.currencyCode}).format(Number(money.amount));
}
