// Static-site metadata tools, outside the browser kit. No network, DOM or storage.
const start='<!-- panel-base:seo:start -->',end='<!-- panel-base:seo:end -->';
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=(value,label,limit)=>{if(typeof value!=='string'||value.length>limit||/[\u0000-\u001f]/.test(value))throw Error(`Use valid ${label}.`);return value.trim();};
export function pageFile(value){
 if(typeof value!=='string'||!value.endsWith('.html')||value.split('/').some(p=>!p||p.startsWith('.')||!/^[a-zA-Z0-9_-]+(?:\.html)?$/.test(p)))throw Error('Use an ordinary relative HTML page path.');
 return value;
}
function https(value,label,query=false){let url;try{url=new URL(value);}catch{throw Error(`Use an absolute HTTPS ${label}.`);}if(url.protocol!=='https:'||url.username||url.password||!query&&url.search||url.hash)throw Error(`Use an HTTPS ${label} without credentials${query?'':', query'} or fragment.`);return url;}
export function seoSettings(config){
 if(!config||typeof config!=='object'||Array.isArray(config))throw Error('Use a site SEO settings object.');
 const siteName=text(config.siteName??'','site name',200),siteUrl=text(config.siteUrl??'','site URL',2000),language=text(config.language??'en','language',35),socialImage=text(config.socialImage??'','sharing image URL',2000);
 if(!/^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{1,8})*$/.test(language))throw Error('Use a language tag such as en or en-US.');
 const base=siteUrl?https(siteUrl,'site URL'):null;if(base&&!base.pathname.endsWith('/'))base.pathname+='/';
 if(socialImage)https(socialImage,'sharing image URL',true);
 if(!Array.isArray(config.pages)||!config.pages.length||config.pages.length>1000)throw Error('Choose between one and 1000 pages.');
 const seen=new Set();
 const pages=config.pages.map(p=>{
  if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Use a page settings object.');
  const file=pageFile(p.file);if(seen.has(file))throw Error('A page is configured more than once.');seen.add(file);
  const title=text(p.title,'page title',500),description=text(p.description,'page description',2000),image=text(p.socialImage??socialImage,'sharing image URL',2000);
  if(!title||!description)throw Error('Give each page a title and description.');
  if(p.index!==undefined&&typeof p.index!=='boolean')throw Error('Index must be true or false.');
  if(image)https(image,'sharing image URL',true);
  const path=file==='index.html'?'':file.replace(/\/index\.html$/,'/');
  return{file,title,description,image,index:p.index!==false,url:base?new URL(path,base).href:null};
 });
 return{siteName,base:base?.href??null,language,pages};
}
function headTags(site,page){
 const meta=(name,value,property=false)=>`<meta ${property?'property':'name'}="${name}" content="${escape(value)}">`;
 const tags=[start,`<title>${escape(page.title)}</title>`,meta('description',page.description),meta('robots',page.index?'index,follow,max-image-preview:large':'noindex,follow'),meta('og:type','website',true),meta('og:title',page.title,true),meta('og:description',page.description,true),meta('twitter:card',page.image?'summary_large_image':'summary'),meta('twitter:title',page.title),meta('twitter:description',page.description)];
 if(site.siteName)tags.push(meta('og:site_name',site.siteName,true));
 if(page.url)tags.push(`<link rel="canonical" href="${escape(page.url)}">`,meta('og:url',page.url,true));
 if(page.image)tags.push(meta('og:image',page.image,true),meta('twitter:image',page.image));
 tags.push(end);return tags.join('\n');
}
export function pageMetadata(html,site,page){
 if(typeof html!=='string'||!/<html\b/i.test(html)||!/<head\b[^>]*>[\s\S]*?<\/head\s*>/i.test(html))throw Error(`Missing document head: ${page.file}`);
 const opens=html.split(start).length-1,closes=html.split(end).length-1;
 if(opens!==closes||opens>1||opens===1&&html.indexOf(start)>html.indexOf(end))throw Error(`Broken SEO markers: ${page.file}`);
 let result=html.replace(/<head\b([^>]*)>([\s\S]*?)<\/head\s*>/i,(whole,attrs,head)=>{
  if(opens&&(!head.includes(start)||!head.includes(end)))throw Error(`SEO markers must be in the head: ${page.file}`);
  head=head.replace(/<!-- panel-base:seo:start -->[\s\S]*?<!-- panel-base:seo:end -->\s*/g,'');
  // First adoption takes ownership only of these standard metadata tags. Existing JSON-LD stays intact.
  head=head.replace(/<title\b[^>]*>[\s\S]*?<\/title\s*>\s*/gi,'').replace(/<(?:meta|link)\b[^>]*>/gi,tag=>{
   const attrs=Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map(m=>[m[1].toLowerCase(),(m[2]??m[3]??m[4]).toLowerCase()]));
   return /^(description|robots)$/.test(attrs.name||'')||/^(og:|twitter:)/.test(attrs.property||attrs.name||'')||attrs.rel?.split(/\s+/).includes('canonical')?'':tag;
  });
  return `<head${attrs}>${head.trimEnd()}\n${headTags(site,page)}\n</head>`;
 });
 result=result.replace(/<html\b([^>]*)>/i,(whole,attrs)=>`<html${attrs.replace(/\s+lang\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,'')} lang="${escape(site.language)}">`);
 return result;
}
export function prepareSEO(config,htmlFiles){
 const site=seoSettings(config),files=new Map(),warnings=[];
 if(!site.base)warnings.push('Site URL is blank: canonical URLs, og:url and sitemap are omitted. Set your own URL when ready.');
 for(const page of site.pages){if(!htmlFiles.has(page.file))throw Error(`Missing page: ${page.file}`);files.set(page.file,pageMetadata(htmlFiles.get(page.file),site,page));}
 const robots=['# Generated by Panel Base SEO','User-agent: *','Allow: /'];
 if(site.base){robots.push('',`Sitemap: ${new URL('sitemap.xml',site.base).href}`);files.set('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${site.pages.filter(p=>p.index).map(p=>`<url><loc>${escape(p.url)}</loc></url>`).join('')}</urlset>\n`);}
 files.set('robots.txt',robots.join('\n')+'\n');
 return{files,warnings,site};
}
