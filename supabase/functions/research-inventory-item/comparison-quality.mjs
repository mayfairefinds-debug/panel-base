import { sellerFacts } from './seller-facts.mjs';
export function comparisonIssues(source, item = {}, strict = false) {
  const issues = [], title=String(source.title||''), notes=String(source.notes||''), productText=`${title} ${source.price_evidence||''}`, text=`${productText} ${notes}`;
  const observations=item.inspection_results||item.observations||{}, facts=sellerFacts(observations);
  const materialFacts=`${facts.notes} ${facts.feedback} ${facts.pricingDetails?.materials||''}`;
  const subject=`${item.title||''} ${item.category||''} ${item.product_type||''} ${observations.item_type||''} ${observations.condition_notes||''} ${observations.research_feedback||''} ${facts.pricingDetails?.construction||''} ${facts.pricingDetails?.materials||''}`;
  if(/\b(?:price|value)\s+guide\b/i.test(title)||/\bper[ -](?:carat|ct|gram|bead)\b/i.test(text))issues.push('Guide or unit price, not a whole-item comparison');
  if(/currency conversion|converted (?:from|to)|after conversion/i.test(notes)||source.converted===true||source.original_currency&&source.original_currency!=='USD')issues.push('Foreign-currency or converted price');
  if(/(?:type|material|stone)\s+(?:is\s+)?assumed|assumed\s+(?:as|to be)|if\s+(?:some|any|the item).*?(?:gold|silver)|upper (?:bound|limit)|not a direct match|general reference|illustrat(?:e|ing).*?(?:range|price)/i.test(notes))issues.push('Conditional or background comparison');
  const finished=/necklace|bracelet|earrings?|brooch|pendant|bolo|\bring\b/i.test(subject);
  if(/\bjade\b/i.test(materialFacts)&&!/\bjade(?:ite)?\b/i.test(productText))issues.push('Jade material is not established in the comparison');
  if(/necklace/i.test(subject)&&/bracelet/i.test(title)&&!/necklace|wrap/i.test(title))issues.push('Bracelet-only comparison does not establish necklace or wrap value');
  if(/hand[ -]?knott|knotted each bead/i.test(subject)&&/\bstretch\b|elastic/i.test(productText))issues.push('Stretch jewelry is not comparable hand-knotted construction');
  if(finished&&(/\b(?:beaded strand|loose beads?|bead(?:ing)? suppl(?:y|ies)|strand of beads)\b/i.test(title)||['bead_supply','component','loose_stone'].includes(source.item_form)))issues.push('Supplies or components compared with finished jewelry');
  const solidGold=/\bsolid\s+(?:(?:\d{1,2})\s*k\s+)?gold\b/i.test(productText),karat=/\b(?:9|10|14|18|22|24)\s*k(?:arat)?\b/i.test(productText),plated=/gold[ -]?(?:plated|filled|tone)|gold over|\b(?:plated|vermeil)\b/i.test(productText);
  if(facts.goldTest?.scope==='components'&&(solidGold||karat&&!plated)&&!/end[ -]?caps?|tips?|mixed[ -]metal|accents?/i.test(productText))issues.push('Only components were tested; whole-item gold comparison is unsupported');
  if(!facts.goldTest&&(solidGold||karat&&!plated))issues.push('Comparison depends on unconfirmed gold content');
  if(/sterling silver|solid silver/i.test(productText)&&facts.pricingDetails?.metalTest!=='Silver acid: positive'&&!/silver.{0,30}(?:acid|xrf|tested)|(?:acid|xrf|tested).{0,30}silver/i.test(facts.notes))issues.push('Comparison depends on unconfirmed silver content');
  const loose=!finished&&/gemstone|faceted|trillion|loose stone/i.test(subject);
  if(loose&&!/\b(?:citrine|quartz|beryl|sapphire|ruby|topaz|diamond|zircon|glass|spinel|danburite|moldavite|goshenite)\b/i.test(materialFacts))issues.push('Loose-stone material is unidentified');
  if(strict||source.price_basis!==undefined) {
    if(source.original_currency!=='USD')issues.push('Original USD currency was not established');
    if(source.price_basis!=='whole_item')issues.push('A whole-item price was not established');
    if(source.match_quality!=='close')issues.push('Only a broad or contextual match');
    if(!source.price_evidence?.trim())issues.push('No recorded price evidence');
    if(source.price_type==='completed_sale'&&(!source.sale_evidence?.trim()||/sold out|out of stock|\badd to cart\b/i.test(source.sale_evidence)))issues.push('Completed-sale status is not established');
    if(source.price_type==='completed_sale') {
      let host='';try{host=new URL(source.url).hostname.toLowerCase();}catch{}
      if(!['ebay.com','poshmark.com','mercari.com','etsy.com','ebay.co.uk'].some(domain=>host===domain||host.endsWith('.'+domain)))issues.push('Retail product page is not a completed-sale record');
    }
  }
  return [...new Set(issues)];
}
export function screenComparisons(sources,item,strict=false) {
  return sources.map(source=>{const issues=comparisonIssues(source,item,strict);return issues.length?{...source,comparable:false,notes:`Evidence check: ${issues.join('; ')}. ${source.notes||''}`}:source;});
}
export function queuePricingWarnings(item) {
  const warnings=[],rows=(item.research_results||[]).filter(r=>/^Comparable pricing pool:/.test(r.rationale||'')&&['completed_sale_price','active_asking_price'].includes(r.field_name));
  if(item.status==='attention'&&item.suggested_price_minor==null)warnings.push('Latest research found no supported price · earlier sources are historical');
  for(const row of rows){const value=row.suggested_value||{},source={...value,url:value.source_url,price_type:row.field_name==='completed_sale_price'?'completed_sale':'active_asking',notes:row.rationale};warnings.push(...comparisonIssues(source,item));if(row.field_name==='completed_sale_price'&&!value.sale_evidence)warnings.push('Reported sale has no recorded proof of completion');}
  if(rows.length===1)warnings.push('Only one accepted comparison');
  const acknowledgment=item.research_results?.find(r=>r.field_name==='seller_evidence')?.suggested_value;
  if(/tested for authenticity|authenticity (?:is|has been) confirmed|confirming.*?genuine/i.test(`${acknowledgment?.test_summary||''} ${acknowledgment?.limitations||''}`)&&!/acid|xrf|laboratory|lab report|gemological|gemmological/i.test(`${item.inspection_results?.condition_notes||''} ${item.inspection_results?.research_feedback||''}`))warnings.push('AI claims authentication not recorded in seller inputs');
  if(rows.length&&!rows.some(r=>r.field_name==='completed_sale_price'))warnings.push('Asking prices only · sales value is unproven');
  return [...new Set(warnings)];
}
export const comparisonPrompt = `PRICE EVIDENCE CHECK: Compare the same product form: finished handmade jewelry is not a supply strand, loose bead, component or generic prayer bracelet. A retail page or Sold out label does not establish a completed sale or the accepted offer amount. Use completed_sale only when the page explicitly establishes a completed sale with its visible final price; otherwise active_asking. Record price_evidence and sale_evidence as short factual excerpts from retrieved evidence, never fabricate either. Set original_currency to the currency actually displayed; do not relabel or convert foreign currency to USD. price_basis must distinguish whole_item from per_carat, per_gram, per_bead, lot or unknown; guides and per-unit rates cannot price the whole item. match_quality=close requires the actual type, materials and construction to match; broad/context matches are not comparable. An upper bound, hypothetical solid-gold match, or a stone guessed from color is not a price recommendation. No magnet attraction is not proof of precious metal; mixed magnetic components cannot justify solid-gold comparisons. Seller-made pieces should be compared with finished handmade work of similar construction, dimensions and materials. Record maker-supplied details as seller-reported, not independently tested; never invent tests, age, wear, operation of clasps, or measurements from a comparable listing. If none pass, return no price and explain what evidence is missing.`;

