import {createShopifyStorefront} from '../platform/shopify-storefront.js';
import {STOREFRONT_CONFIG} from '../storefront-config.js';
import {mountMayfaireShop} from './shop.js';
const shop=mountMayfaireShop(document.querySelector('[data-mayfaire-shop]'),{
  storefront:createShopifyStorefront(STOREFRONT_CONFIG),collectionHandle:'mayfaire-fire',softwareProductId:STOREFRONT_CONFIG.productId,softwareReady:STOREFRONT_CONFIG.deliveryReady,
});
addEventListener('pagehide',event=>{if(!event.persisted)shop.dispose();});
