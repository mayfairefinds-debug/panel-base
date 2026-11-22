import {sellerFacts,sellerDescription} from '../research-inventory-item/seller-facts.mjs';
export const listingDisclaimer='About this description: This AI-assisted listing is based on photos and seller-supplied information. Appearance and markings alone do not verify metal purity, stone identity, age or maker. Reported tests and maker attribution are identified separately.';
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const stones=/\b(?:diamonds?|rub(?:y|ies)|sapphires?|emeralds?|jade(?:ite)?|nephrite|quartz|llanite|sodalite|dumortierite|agate|amethyst|citrine|topaz|opal|turquoise|lapis(?: lazuli)?|garnet|aquamarine|tanzanite|moissanite|zircon(?:ia)?|spinel|onyx|malachite|magnesite|moonstone|peridot|tourmaline|beryl|moldavite|goshenite|danburite)\b/gi;
export function makerConfirmation(value) {
 if(!value||typeof value!=='object')return null;
 const name=typeof value.name==='string'?value.name.trim().slice(0,100):'',basis=typeof value.basis==='string'?value.basis.trim().slice(0,500):'';
 return name&&basis&&['maker','documentation','specialist'].includes(value.method)?{name,basis,method:value.method}:null;
}
// Deliberately conservative wording, not an authentication engine or a calibrated confidence score.
export function publicListing(item={},business='') {
 const observations=item.inspection_results||{},facts=sellerFacts(observations),confirmed=makerConfirmation(observations.confirmed_maker);
 const changes=new Set(),supplied=String(facts.pricingDetails.materials||'').trim();
 const maker=confirmed?.name||null;
 const suspects=[item.brand,item.vendor].filter(v=>typeof v==='string'&&v.trim()&&v.trim()!==business&&v.trim()!==maker&&!/^(?:unknown|unbranded|n\/?a|none|mayfaire finds)$/i.test(v.trim()));
 function clean(raw){let text=String(raw||'');
   for(const name of suspects){const re=new RegExp(`(?<![\\p{L}\\p{N}])${escape(name.trim())}(?![\\p{L}\\p{N}])`,'giu');if(re.test(text)){changes.add('Unconfirmed maker withheld');text=text.replace(re,'');}}
   text=text.replace(/\b(?:925|900|800|999)\b(?=\s*(?:sterling|silver))/gi,'');
   text=text.replace(/\b(?:solid\s+)?(?:(?:8|9|10|12|14|18|22|24)\s*(?:k|kt|karat)\s+)?gold(?:[ -](?:plated|filled|tone))?\b/gi,()=>{changes.add('Metal described by appearance; recorded tests remain separate');return 'gold-tone';});
   text=text.replace(/\b(?:sterling(?:\s+silver)?|(?:solid\s+|925\s+)?silver(?:[ -](?:plated|tone))?)\b/gi,()=>{changes.add('Metal described by appearance; recorded tests remain separate');return 'silver-tone';});
   text=text.replace(/\b(?:platinum|palladium)\b/gi,()=>{changes.add('Unconfirmed precious metal withheld');return 'metal';});
   text=text.replace(/\b(?:8|9|10|12|14|18|22|24)\s*(?:k|kt|karat)\b/gi,()=>{changes.add('Unconfirmed fineness withheld');return '';});
   text=text.replace(stones,()=>{changes.add('Stone identity kept out of unqualified claims');return 'stone';});
   text=text.replace(/\b(?:natural|cultured|freshwater|saltwater)?\s*pearls?\b/gi,()=>{changes.add('Pearl identity not established by photos');return 'pearl-like bead';});
   text=text.replace(/\b(?:GIA|IGI|AGS)(?:[- ]certified)?\b/gi,()=>{changes.add('Unverified laboratory attribution withheld');return '';});
   text=text.replace(/\b(?:natural|genuine|authentic(?:ated)?|certified|untreated|unheated|lab(?:oratory)?[- ]grown|synthetic|pure|solid)\s*/gi,()=>{changes.add('Unverified authenticity, origin or treatment wording withheld');return '';});
   text=text.replace(/\b(vintage|antique)(?![- ]style)\b/gi,(_,word)=>{changes.add('Age presented as style, not a dated attribution');return word.toLowerCase()+'-style';});
   text=text.replace(/\b(?:circa\s*)?(?:17|18|19|20)\d{2}s?\b/gi,()=>{changes.add('Unconfirmed date withheld');return '';});
   return text.replace(/\s{2,}/g,' ').replace(/^[\s,;:-]+|[\s,;:-]+$/g,'').trim();
 }
 let title=clean(String(item.listing_title||item.title||'').replace(/\s*· seller-tested \d+k gold/gi,''))||'Jewelry item';
 if(facts.goldTest&&facts.goldTest.scope!=='components')title=title.replace(/gold-tone/gi,'metal')+` · seller-tested ${facts.goldTest.karat}k gold`;
 // Regenerate evidence disclosures from recorded facts, not an earlier AI paraphrase.
 const raw=String(item.description||'').replace(/^About this description:[^\n]*/gmi,'').replace(/Size \(seller checked\):[^\n]*/gi,'').replace(/Seller reports an acid-test result[^\n]*/gi,'').replace(/^(?:Seller-reported (?:acid test|gold test \(method unspecified\)):(?:)|Seller reports a positive silver acid test;|Materials \((?:maker|seller)-supplied information\):|Maker attribution supplied by seller:)[^\n]*/gmi,'');
 let description=clean(raw.replace(/[^.!?\n]*\b(?:certified|authenticated|GIA|IGI|AGS)\b[^.!?\n]*[.!?]?/gi,''))||'See photos for the item’s design and visible condition.';
 description=sellerDescription(description,{...facts,goldTest:null});
 if(facts.goldTest)description+=`\n\nSeller-reported ${facts.goldTest.method.includes('acid')?'acid test':'gold test (method unspecified)'}: result consistent with ${facts.goldTest.karat}k gold${facts.goldTest.scope==='components'?` for ${facts.goldTest.component} only; the rest of the item is untested`:''}; this does not establish solid construction or laboratory certification.`;
 if(facts.pricingDetails.metalTest==='Silver acid: positive')description+='\n\nSeller reports a positive silver acid test; exact fineness and solid construction are not established.';
 if(supplied){description+=`\n\nMaterials (${facts.pricingDetails.origin==='seller_made'?'maker':'seller'}-supplied information): ${supplied}. Stone identity and treatments have not been independently verified.`;}
 if(confirmed)description+=`\n\nMaker attribution supplied by seller: ${maker}.`;
 const tags=[...new Set((Array.isArray(item.tags)?item.tags:[]).map(clean).filter(Boolean))].slice(0,30);
 description=description.slice(0,5000-listingDisclaimer.length-2).trimEnd()+'\n\n'+listingDisclaimer;
 return {title:title.slice(0,200),description,vendor:maker||business||null,brand:maker,tags,productType:clean(item.product_type||item.category),condition:clean(item.condition),changes:[...changes],makerConfirmed:!!confirmed};
}

