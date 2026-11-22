import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {suggestSEO} from './release/seo-context.mjs';
export async function storeSuggestions({directory='public',shop,siteName,collection=null,collectionTitle='',siteDescription=''}={}){
 if(typeof shop!=='string'||!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop))throw Error('Explicitly choose the store’s myshopify.com hostname.');
 if(typeof siteName!=='string'||!siteName.trim())throw Error('Provide the actual store name with --name.');
 const {createShopifyStorefront}=await import(pathToFileURL(resolve(directory,'platform/shopify-storefront.js')).href);
 const catalog=await createShopifyStorefront({shop}).catalog({first:20,collectionHandle:collection});
 const draft=suggestSEO({siteName,collectionTitle,siteDescription,products:catalog.nodes,partial:catalog.pageInfo.hasNextPage});
 return{...draft,scope:{...draft.scope,shop,collectionHandle:collection}};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  const args=process.argv.slice(2),options={};
  if(args.includes('--help'))console.log('node seo-suggest.mjs --directory public --shop your-shop.myshopify.com --name "Your shop" [--collection handle] [--collection-title "Collection name"] [--description "Actual site description"]\nReads at most 20 public products once and prints reviewable metadata drafts. No AI cost, writes, checkout or account connection.');
  else{const keys={'--directory':'directory','--shop':'shop','--name':'siteName','--collection':'collection','--collection-title':'collectionTitle','--description':'siteDescription'};for(let i=0;i<args.length;i++){if(!keys[args[i]]||!args[i+1]||args[i+1].startsWith('--'))throw Error('Unknown or incomplete option. Use --help.');options[keys[args[i++]]]=args[i];}console.log(JSON.stringify(await storeSuggestions(options),null,2));}
 }catch(e){console.error(e.message);process.exitCode=1;}
}
