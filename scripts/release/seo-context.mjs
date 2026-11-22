// Suggestions are plain drafts from explicitly supplied public context. No writes or AI calls.
import {productSEO} from './seo-product.mjs';
const clean=value=>String(value??'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim();
function excerpt(value,limit){const s=clean(value);if(s.length<=limit)return s;const cut=s.slice(0,limit-1);return cut.slice(0,cut.lastIndexOf(' ')>limit/2?cut.lastIndexOf(' '):cut.length)+'…';}
export function suggestSEO(context){
 if(!context||typeof context!=='object'||Array.isArray(context))throw Error('Provide explicit public site/store context.');
 const siteName=clean(context.siteName),collection=clean(context.collectionTitle);
 if(!siteName||siteName.length>200)throw Error('Provide the actual site/store name.');
 if(!Array.isArray(context.products)||context.products.length>1000)throw Error('Provide up to 1000 public products.');
 const seen=new Set(),products=[];
 for(const p of context.products){
  if(!p||typeof p.id!=='string'||!p.id||seen.has(p.id))throw Error('Each product needs a distinct source ID.');seen.add(p.id);
  const title=clean(p.title),description=clean(p.description);if(!title)throw Error('Each source product needs its real title.');
  const currentTitle=clean(p.seo?.title),currentDescription=clean(p.seo?.description),sourceImageAlt=clean(p.featuredImage?.altText),filenameAlt=/^(?:[\w .-]+\.(?:jpe?g|png|webp|gif|avif)|(?:image|photo|product)[-_ ]?\d*)$/i.test(sourceImageAlt),warnings=[];
  if(!description)warnings.push('Add a factual description before applying a product search summary.');
  if(!p.featuredImage?.url)warnings.push('No product image was supplied.');
  if(p.featuredImage?.url&&!clean(p.featuredImage.altText))warnings.push('Image description is missing; review the proposed text against the actual image.');
  if(filenameAlt)warnings.push('Existing image description looks like a filename; review the proposed product-name description.');
  const suggestion=productSEO({title:`${title} | ${siteName}`,description});
  products.push({sourceId:p.id,sourceTitle:title,title:currentTitle||suggestion.title,description:currentDescription||suggestion.description,image:p.featuredImage?.url||null,sourceImageAlt,imageAlt:sourceImageAlt&&!filenameAlt?sourceImageAlt:title,keptExistingTitle:!!currentTitle,keptExistingDescription:!!currentDescription,requiresReview:true,warnings});
 }
 const names=products.slice(0,3).map(p=>p.sourceTitle).join(', '),summary=clean(context.siteDescription)||(products.length?`Explore ${collection||'the collection'} from ${siteName}: ${names}.`:'');
 return{mode:'source-based-draft',requiresReview:true,scope:{products:products.length,partial:context.partial===true,collection:collection||null},homepage:{title:excerpt(collection?`${collection} | ${siteName}`:siteName,100),description:excerpt(summary,160),requiresReview:true},products,warnings:[...(context.partial===true?['This is a bounded catalog sample, not a description of the entire store.']:[]),...(!summary?['Add a factual site description; no products or description were supplied.']:[]),'These drafts reuse supplied wording; they do not verify authenticity, materials, certifications or claims. No page or product has been changed.']};
}
