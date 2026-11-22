// Prepare a narrow, reviewable provider change from connected live snapshots. Never deploys.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
function replaceOnce(text,from,to){if(text.split(from).length!==2)throw Error('Live source differs from the reviewed SEO change. Refresh and inspect before preparing.');return text.replace(from,to);}
export function prepareProductSEO(snapshot,core){
 if(!['create-shopify-draft','shopify-inventory'].includes(snapshot.slug)||!Array.isArray(snapshot.files)||typeof snapshot.verify_jwt!=='boolean')throw Error('Use the expected connected live function snapshot.');
 const files=snapshot.files.map(f=>({name:f.name,content:f.content})),entry=files.find(f=>f.name.endsWith('/'+snapshot.slug+'/index.ts'));if(!entry)throw Error('Missing function entrypoint.');
 if(files.some(f=>f.name.endsWith('/_shared/product-seo.mjs')))throw Error('SEO helper already exists. Inspect the current deployment rather than replaying.');
 if(snapshot.slug==='create-shopify-draft'){
  entry.content=replaceOnce(entry.content,"import {publicListing} from '../_shared/listing-evidence.mjs';","import {publicListing,listingDisclaimer} from '../_shared/listing-evidence.mjs';\nimport {productSEO} from '../_shared/product-seo.mjs';");
  entry.content=replaceOnce(entry.content,'alt: String(photo.original_filename ?? title)','alt: title');
  entry.content=replaceOnce(entry.content,'          title,\n          descriptionHtml:','          title,\n          seo: productSEO({...listing,descriptionSuffix:listingDisclaimer}),\n          descriptionHtml:');
 }else{
  entry.content=replaceOnce(entry.content,'product { id title description descriptionHtml vendor productType status updatedAt featuredImage { url altText } }','product { id title description descriptionHtml vendor productType status updatedAt seo { title description } featuredImage { url altText } }');
  entry.content=replaceOnce(entry.content,"'sync','product','variant'","'sync','product','seo','variant'");
  entry.content=replaceOnce(entry.content,"if(action==='product') { const result=await gql(productMutation", "if(action==='product'||action==='seo') { const result=await gql(productMutation");
  const validation=files.find(f=>f.name.endsWith('/shopify-inventory/validation.mjs'));if(!validation)throw Error('Missing inventory validation.');
  validation.content="import {validateSEO} from '../_shared/product-seo.mjs';\n"+validation.content;
  validation.content=replaceOnce(validation.content,"  if(action==='product') {","  if(action==='seo'){try{return{seo:validateSEO({title:body.seoTitle,description:body.seoDescription})};}catch(error){invalid(error.message);}}\n  if(action==='product') {");
 }
 const prefix=entry.name.slice(0,entry.name.lastIndexOf('/'+snapshot.slug+'/'));
 files.push({name:prefix+'/_shared/product-seo.mjs',content:core});
 const changes=files.map(f=>({name:f.name,sha256:hash(f.content),changed:!snapshot.files.some(old=>old.name===f.name&&old.content===f.content)}));
 return{deployment:{name:snapshot.slug,entrypoint_path:entry.name,verify_jwt:snapshot.verify_jwt,files},review:{name:snapshot.slug,previousVersion:snapshot.version,previousSourceHash:snapshot.ezbr_sha256,changed:changes.filter(x=>x.changed),preserved:changes.filter(x=>!x.changed).length,coreSha256:hash(core)}};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  const directory=resolve(process.argv[2]||'.local/product-seo-2026-11-19'),core=await readFile(new URL('../dist/core/product-seo.js',import.meta.url),'utf8'),reviews=[];await mkdir(directory,{recursive:true});
  for(const name of ['create-shopify-draft','shopify-inventory']){const snapshot=JSON.parse(await readFile(join(directory,name+'-before.json'),'utf8'));const result=prepareProductSEO(snapshot,core);await writeFile(join(directory,name+'-prepared.json'),JSON.stringify(result.deployment,null,2)+'\n',{mode:0o600});reviews.push(result.review);}
  await writeFile(join(directory,'review.json'),JSON.stringify(reviews,null,2)+'\n',{mode:0o600});console.log(JSON.stringify(reviews,null,2));
 }catch(error){console.error(error.message);process.exitCode=1;}
}
