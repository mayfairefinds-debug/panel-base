import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,readdir,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {prepareSEO,seoSettings} from '../scripts/release/seo.mjs';
import {configureSEO} from '../scripts/site-seo.mjs';
import {suggestSEO} from '../scripts/release/seo-context.mjs';
import {storeSuggestions} from '../scripts/seo-suggest.mjs';
import {createPreview} from '../scripts/release/serve.mjs';
import {once} from 'node:events';

const html='<!doctype html><html lang="en" data-theme="paper"><head><meta charset="utf-8"><title>Old</title><meta name="description" content="old"><link rel="canonical" href="https://old.example/"><script type="application/ld+json">{"@type":"Product"}</script><script src="app.js"></script></head><body><h1>Original</h1></body></html>';
const config=(more={})=>({siteName:'A & B',siteUrl:'https://owner.example/shop/',language:'en-US',socialImage:'https://images.example/hero.jpg?v=1',pages:[{file:'index.html',title:'Actual <title> & "name"',description:'Known facts, not inventions.'}],...more});

test('SEO produces static escaped metadata, preserving content, scripts and existing structured data',()=>{
 const {files}=prepareSEO(config(),new Map([['index.html',html]])),page=files.get('index.html');
 assert.match(page,/<title>Actual &lt;title&gt; &amp; &quot;name&quot;<\/title>/);
 assert.equal((page.match(/<title>/g)||[]).length,1);assert(!page.includes('https://old.example'));
 assert.match(page,/lang="en-US"/);assert.match(page,/data-theme="paper"/);assert.match(page,/<meta charset="utf-8">/);
 assert.match(page,/<body><h1>Original<\/h1><\/body>/);assert.match(page,/"@type":"Product"/);assert.match(page,/<script src="app.js"><\/script>/);
 assert.match(page,/href="https:\/\/owner.example\/shop\/"/);assert.match(page,/hero.jpg\?v=1/);
 assert.match(files.get('robots.txt'),/Sitemap: https:\/\/owner.example\/shop\/sitemap.xml/);
 const again=prepareSEO(config(),new Map([['index.html',page]]));assert.equal(again.files.get('index.html'),page);
});

test('blank identity omits domain tags; sitemap excludes noindex pages and respects subdirectory URLs',()=>{
 const blank=prepareSEO(config({siteUrl:'',socialImage:''}),new Map([['index.html',html]]));
 assert(!blank.files.has('sitemap.xml'));assert(!blank.files.get('index.html').includes('rel="canonical"'));assert(!blank.files.get('index.html').includes('og:image'));assert.equal(blank.warnings.length,1);
 const settings=config({pages:[{file:'index.html',title:'Home',description:'Home.'},{file:'guide/index.html',title:'Guide',description:'Guide.'},{file:'draft.html',title:'Draft',description:'Draft.',index:false}]});
 const {files}=prepareSEO(settings,new Map(settings.pages.map(p=>[p.file,html])));
 assert.match(files.get('sitemap.xml'),/https:\/\/owner.example\/shop\/guide\//);assert(!files.get('sitemap.xml').includes('draft.html'));assert.match(files.get('draft.html'),/noindex,follow/);
});

test('invalid URLs, paths, duplicate pages, indexing values and broken markers stop before output',()=>{
 for(const siteUrl of ['javascript:alert(1)','https://a:b@owner.example','https://owner.example/?q=x','https://owner.example/#x'])assert.throws(()=>seoSettings(config({siteUrl})));
 for(const file of ['../index.html','/index.html','.private.html','x//index.html','x\\index.html'])assert.throws(()=>seoSettings(config({pages:[{file,title:'x',description:'x'}]})));
 assert.throws(()=>seoSettings(config({pages:[{file:'index.html',title:'x',description:'x',index:'false'}]})));
 assert.throws(()=>seoSettings(config({pages:[...config().pages,...config().pages]})),/more than once/);
 assert.throws(()=>prepareSEO(config(),new Map([['index.html',html.replace('</head>','<!-- panel-base:seo:start --></head>')]])),/markers/);
});

test('file preview is read-only; Apply retains backup, is repeatable and serves crawler MIME types',async()=>{
 const root=await mkdtemp(join(tmpdir(),'base-seo-')),directory=join(root,'public'),configPath=join(root,'seo.config.json');
 try{
  await mkdir(directory);await writeFile(join(directory,'index.html'),html);await writeFile(configPath,JSON.stringify(config()));
  const preview=await configureSEO({directory,configPath});assert.equal(preview.applied,false);assert.equal(await readFile(join(directory,'index.html'),'utf8'),html);assert.deepEqual(await readdir(root),['public','seo.config.json']);
  const applied=await configureSEO({directory,configPath,apply:true});assert.equal(await readFile(join(applied.backup,'index.html'),'utf8'),html);assert.equal(applied.changed.length,3);
  assert.deepEqual((await configureSEO({directory,configPath,apply:true})).changed,[]);
  const server=createPreview({root:directory,prefix:'/shop'});server.listen(0,'127.0.0.1');await once(server,'listening');
  try{const base=`http://127.0.0.1:${server.address().port}/shop`;assert.match((await fetch(base+'/sitemap.xml')).headers.get('content-type'),/^application\/xml/);assert.match((await fetch(base+'/robots.txt')).headers.get('content-type'),/^text\/plain/);assert.match(await(await fetch(base+'/')).text(),/<title>Actual/);assert.equal((await fetch(base+'/.seo-backups/')).status,404);}finally{await new Promise(r=>server.close(r));}
 }finally{await rm(root,{recursive:true,force:true});}
});

test('missing pages and custom crawler conflicts prevent all writes',async()=>{
 const root=await mkdtemp(join(tmpdir(),'base-seo-conflict-')),configPath=join(root,'config.json'),directory=join(root,'public');
 try{
  await mkdir(directory);await writeFile(join(directory,'index.html'),html);await writeFile(configPath,JSON.stringify(config({pages:[...config().pages,{file:'missing.html',title:'x',description:'x'}]})));
  await assert.rejects(configureSEO({directory,configPath,apply:true}),/ENOENT/);assert.equal(await readFile(join(directory,'index.html'),'utf8'),html);
  await writeFile(configPath,JSON.stringify(config()));await writeFile(join(directory,'robots.txt'),'User-agent: *\nDisallow: /private/\n');await assert.rejects(configureSEO({directory,configPath,apply:true}),/custom rules/);
  await rm(join(directory,'robots.txt'));await writeFile(join(directory,'sitemap.xml'),'Old domain');await writeFile(configPath,JSON.stringify(config({siteUrl:''})));await assert.rejects(configureSEO({directory,configPath,apply:true}),/sitemap already exists/);
  assert.equal(await readFile(join(directory,'index.html'),'utf8'),html);
  if(process.platform!=='win32'){await rm(join(directory,'sitemap.xml'));await writeFile(configPath,JSON.stringify(config()));await rm(join(directory,'index.html'));await symlink(configPath,join(directory,'index.html'));await assert.rejects(configureSEO({directory,configPath,apply:true}),/ordinary site file/);}
 }finally{await rm(root,{recursive:true,force:true});}
});

test('context drafts preserve supplied uncertainty and existing overrides, flag gaps, never mutate sources',()=>{
 const context={siteName:'Actual store',collectionTitle:'Brooches',partial:true,products:[{id:'one',title:'Silver-tone pin',description:'<p>Metal identity is unconfirmed.</p>',featuredImage:{url:'https://images.example/pin.jpg',altText:''}},{id:'two',title:'Another pin',description:'',seo:{title:'Seller title',description:'Seller description'}}]},before=JSON.stringify(context);
 const draft=suggestSEO(context);assert.equal(JSON.stringify(context),before);assert.equal(draft.requiresReview,true);assert.equal(draft.scope.partial,true);assert.match(draft.products[0].description,/unconfirmed/);assert(!draft.products[0].description.includes('<p>'));assert.equal(draft.products[1].title,'Seller title');assert.equal(draft.products[1].description,'Seller description');assert(draft.products[1].warnings.length>=2);assert.equal(draft.products[1].image,null);
 assert.throws(()=>suggestSEO({...context,products:[context.products[0],context.products[0]]}),/distinct source/);
 const filename=suggestSEO({...context,products:[{...context.products[0],featuredImage:{url:'https://images.example/pin.jpg',altText:'product-1.jpg'}}]});assert.equal(filename.products[0].sourceImageAlt,'product-1.jpg');assert.equal(filename.products[0].imageAlt,'Silver-tone pin');assert.match(filename.products[0].warnings.join(' '),/filename/);
});

test('store suggestion adapter makes one bounded public read using the existing reader',async t=>{
 const calls=[];t.mock.method(globalThis,'fetch',async(url,options)=>{calls.push({url,options});return new Response(JSON.stringify({data:{products:{nodes:[{id:'one',title:'Public pin',description:'Visible enamel pin.'}],pageInfo:{hasNextPage:true,endCursor:'next'}}}}),{status:200});});
 const draft=await storeSuggestions({directory:resolve('dist'),shop:'selected-shop.myshopify.com',siteName:'Selected shop'});
 assert.equal(calls.length,1);assert.equal(JSON.parse(calls[0].options.body).variables.first,20);assert(!JSON.parse(calls[0].options.body).query.includes('mutation'));assert.equal(calls[0].options.credentials,'omit');assert.equal(draft.products[0].sourceId,'one');assert.equal(draft.scope.partial,true);
});
