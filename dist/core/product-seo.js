// Public listing text in, search metadata out. No account, storage, network or DOM assumptions.
export function seoPlainText(value){return String(value??'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/[\u0000-\u001f\u007f\s]+/g,' ').trim();}
function excerpt(value,limit){const text=seoPlainText(value);if(text.length<=limit)return text;const cut=text.slice(0,limit-1),space=cut.lastIndexOf(' ');return cut.slice(0,space>limit/2?space:cut.length)+'…';}
export function productSEO({title,description,descriptionSuffix=''}={}){const text=String(description??'');const body=descriptionSuffix&&text.endsWith(descriptionSuffix)?text.slice(0,-descriptionSuffix.length).trimEnd():text;return{title:excerpt(title,70),description:excerpt(body,160)};}
export function validateSEO({title,description}={}){
 for(const [key,value,limit]of [['title',title,70],['description',description,160]])if(typeof value!=='string'||!value.trim()||value.trim().length>limit||/[\u0000-\u001f\u007f]/.test(value))throw Error(`Use a nonempty search ${key} of at most ${limit} characters.`);
 return{title:title.trim(),description:description.trim()};
}
