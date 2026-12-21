import {readFile,writeFile,mkdir,rename,rm,mkdtemp,lstat} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join,posix} from 'node:path';
import {isBaseAsset} from '../apps/panel-base/serve.mjs';
import {CHECKLIST} from '../dist/checklist.js';
import {filesUnder,sha256,verifyRelease} from './release/verify.mjs';
import {zipFiles} from './release/zip.mjs';
import {seoSettings} from './release/seo.mjs';

const repository=fileURLToPath(new URL('../',import.meta.url));
const directories=new Set(['embed','core','platform','atoms','display','charts','components','effects','presets','registry','tools']);
const pathAllowed=path=>path==='embed/example.json'||!path.split('/').some(part=>part.startsWith('.')||!part||part==='..')&&!path.includes('\\')&&(/^[a-zA-Z0-9_./ -]+\.(?:html|js|css|svg)$/.test(path)||['robots.txt','sitemap.xml'].includes(path));

export function verifyReferences(files){
 for(const [path,body]of files){
  if(!/\.(?:js|html|css)$/.test(path))continue;
  const source=body.toString('utf8'),references=[];
  if(path.endsWith('.js'))for(const match of source.matchAll(/\b(?:import|export)\s+(?:[^;'"\n]*?\sfrom\s*)?['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g))references.push(match[1]||match[2]);
  if(path.endsWith('.html'))for(const match of source.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/g))references.push(match[1]);
  if(path.endsWith('.css')){
   for(const match of source.matchAll(/@import\s+['"]([^'"]+)['"]|url\(\s*['"]?([^'"\s)]+)['"]?\s*\)/g))references.push(match[1]||match[2]);
  }
  for(const reference of references){
   if(/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(reference))continue;
   if(reference.startsWith('/'))throw Error(`Nonportable absolute reference in ${path}: ${reference}`);
   const relative=reference.split(/[?#]/)[0];if(!relative)continue;
   const target=posix.normalize(posix.join(posix.dirname(path),relative));
   const expected=relative.endsWith('/')?posix.join(target,'index.html'):target;
   if(!files.has(expected))throw Error(`Missing packaged dependency: ${path} → ${reference}`);
  }
 }
}

const instructions=version=>`# Panel Base ${version} — standalone starter

This folder contains the original Panel Base browser program, reusable atoms, working examples and checks. No installation or build is required to upload the public website. Merchant's Square, business records, server credentials and browser data are excluded.

## Put it online

Upload the CONTENTS of public/ to an ordinary static web host, or upload the separate panel-base-website ZIP. index.html must be at the web directory's root. Do not upload this enclosing starter folder, manifest or preview scripts. The website also works in a subdirectory such as /my-site/.

For Cloudflare, open https://cloudflare.com/drop and upload the website ZIP or public folder. Cloudflare documents a one-hour preview; claim it into your account to keep it, then connect a domain when ready. You do not need a domain to begin. Follow Cloudflare's account, plan and domain requirements; the Base package does not include paid hosting. See https://developers.cloudflare.com/changelog/post/2026-07-08-cloudflare-drag-and-drop/ and https://developers.cloudflare.com/workers/static-assets/ .

This package does not automate account connection, checkout or deployment. It contains no placeholder deploy button. The source remains editable; publishing edits means uploading/redeploying your changed public files.

## Preview locally (optional Node 22+)

From this folder run:

    node verify.mjs
    node serve.mjs

Open http://127.0.0.1:4180/ . No npm install is needed. PORT changes the preview port; BASE_PREFIX=/example tests serving under a subdirectory. Keep serve.mjs running while previewing. Opening public/index.html directly with file:// does not support normal browser module loading.

## Explore and customize

- public/index.html + public/app.js + public/style.css: workspace composition, sample tools and local settings.
- public/storefront-config.js + public/purchase.js: owner-specific public Shopify purchase example; delivery readiness starts disabled.
- seo.config.json + site-seo.mjs: editable site/page search and sharing metadata. Preview with npm run seo:preview; apply to public files with npm run seo:apply. See SEO.md. Your site URL starts blank.
- public/library.html: the full 194-entry kit and additional examples.
- public/layers.html: assembled tool, charts and business configurations.
- public/forms.html: native form editing and input tools.
- public/notes.html: local notes, original captures, revisions and backups.
- public/tokens.css: shared theme values.
- public/components.js: reusable components, or import individual modules and their dependencies.
- public/{core,platform,atoms,display,charts,components,effects,presets}/: the seven shared layers.

Use a normal text/code editor or your coding assistant to change these files. See CUSTOMIZE.md. The movable panels and scratchpad are functional, but this release does not include a general visual website builder.

## What stays local

Notes, layouts and preferences stay in this browser and origin. Back up Notes before changing host/domain or clearing storage. No saved values from the original operator are included. Profile/contact edits are session-only. Demo sales/trends are samples. No customer sign-in, server storage, payment collection, paid-download authorization or automatic engine updater is installed. The public Shopify example can read products and prepare a hosted checkout after an explicit action, but delivery readiness starts disabled. Its public store/product identifiers belong to the original owner; replace them when building your own shop.

Browser camera/mic/pen support requires suitable devices, permissions and usually HTTPS. Static hosting does not include the optional local Windows recognition server or an online transcription provider. Browser-native recognition is platform-dependent; originals and manual transcription remain available. Nothing requests hardware permission just to install.

## Verify your copy

node verify.mjs checks every payload file against manifest.json and rejects missing, changed, extra or linked files. Run it before editing; intentional edits will change the hashes. SHA-256 detects accidental changes, not authorship: this manifest is not a signed automatic-update release.

This is a release candidate for the owner to review. Commercial license, pricing, support and purchase delivery terms have not been selected. Packaging does not activate a Shopify product or billing.
`;
const customize=`# Customize your copy

Edit public/index.html to compose your own page. Keep the existing IDs used by public/app.js when retaining the demo application; its event handlers require those controls. For a new application, write your own entry module and import only the components you need. Do not load app.js on a page without its demo markup.

The Get Panel Base panel is the original owner's software offer. public/storefront-config.js contains its public Shopify store/product/variant identifiers and approved checkout hosts, with deliveryReady false. When adapting it for your own shop, explicitly replace those identifiers and the offer content in public/index.html, or remove the purchase composition and its app.js mounting code. Never put Admin/private access tokens in these files. Enabling deliveryReady controls sales presentation only: private downloads still require a separate server that verifies purchases. The generic public/platform/shopify-storefront.js adapter is independent of this owner configuration. Shopify handles payment on its own checkout page.

Atoms work without the full workspace. public/library.html shows their actual implementations and links to source. Use native semantic controls; page/application modules own data and persistence. Visual components should not own credentials or application-specific selectors. Reuse source modules with their relative imports intact.

Themes live in public/tokens.css. public/style.css is the workspace presentation, not a general engine theme. Keep your own content and customization separate from engine internals if you plan to merge future releases.

To test interactions, visit public/library-checks.html, public/atom-checks.html and public/verify.html through your HTTP preview. They use fixtures rather than business data. Recognition, screen reader and physical-device behavior depend on your environment.

Deploy by uploading public/ again. A static website cannot replace its hosted files by itself. No remote updating or shared account service is assumed. Any future online editing, payment, private storage or publishing API needs a trusted backend and explicitly defined ownership.

SEO settings live in seo.config.json. Change the site/page fields whenever needed, run node site-seo.mjs --directory public to preview, then add --apply to generate static HTML metadata and crawler files. Set your own HTTPS siteUrl (including a hosting subdirectory, if any) before generating canonical URLs and a sitemap. Never use the original owner's domain as your canonical. SEO.md explains fields, backups and manual customization without Node. Applying settings changes your local files, not the hosted site; upload them when ready. Optional attribution is an ordinary visible link you choose to include, not a required link network.
`;

export async function collectPayload({sourceRoot=repository}={}){
 const publicFiles=new Map(),dist=join(sourceRoot,'dist');
 const entries=await (await import('node:fs/promises')).readdir(dist,{withFileTypes:true});
 for(const entry of entries){
  const selected=isBaseAsset(`/${entry.name}`)||directories.has(entry.name);
  if(!selected)continue;
  if(entry.isSymbolicLink())throw Error(`Symlink is not a release file: ${entry.name}`);
  const names=entry.isDirectory()?(await filesUnder(join(dist,entry.name))).map(path=>`${entry.name}/${path}`):[entry.name];
  for(const path of names){
   if(!pathAllowed(path)||!isBaseAsset(`/${path}`))throw Error(`Unexpected public file: ${path}`);
   if(!(await lstat(join(dist,path))).isFile())throw Error(`Not an ordinary file: ${path}`);
   publicFiles.set(path,await readFile(join(dist,path)));
  }
 }
 verifyReferences(publicFiles);
 for(const entry of CHECKLIST)if(!publicFiles.has(entry.source))throw Error(`Missing catalog source: ${entry.source}`);
 const {version}=JSON.parse(await readFile(join(sourceRoot,'package.json'),'utf8'));
 if(!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(version))throw Error('Invalid release version');
 const payload=new Map([...publicFiles].map(([path,bytes])=>[`public/${path}`,bytes]));
 for(const name of ['verify.mjs','serve.mjs'])payload.set(name,await readFile(new URL(`./release/${name}`,import.meta.url)));
 payload.set('site-seo.mjs',await readFile(new URL('./site-seo.mjs',import.meta.url)));
 payload.set('release/seo.mjs',await readFile(new URL('./release/seo.mjs',import.meta.url)));
 payload.set('seo-suggest.mjs',await readFile(new URL('./seo-suggest.mjs',import.meta.url)));
 payload.set('release/seo-context.mjs',await readFile(new URL('./release/seo-context.mjs',import.meta.url)));
 payload.set('release/seo-product.mjs',Buffer.from("export {productSEO} from '../public/core/product-seo.js';\n"));
 const seoPath=join(sourceRoot,'seo.config.json'),seoStat=await lstat(seoPath);
 if(!seoStat.isFile()||seoStat.isSymbolicLink())throw Error('SEO settings must be an ordinary release file.');
 const seo=seoSettings(JSON.parse(await readFile(seoPath,'utf8')));
 const starterSEO={siteName:seo.siteName,siteUrl:'',language:seo.language,socialImage:'',pages:seo.pages.map(({file,title,description,index})=>({file,title,description,index}))};
 payload.set('seo.config.json',Buffer.from(JSON.stringify(starterSEO,null,2)+'\n'));
 payload.set('SEO.md',await readFile(new URL('../docs/SEO.md',import.meta.url)));
 payload.set('README.md',Buffer.from(instructions(version)));
 payload.set('CUSTOMIZE.md',Buffer.from(customize));
 payload.set('package.json',Buffer.from(JSON.stringify({name:'panel-base-standalone',version,private:true,type:'module',scripts:{start:'node serve.mjs',verify:'node verify.mjs','seo:preview':'node site-seo.mjs --directory public','seo:apply':'node site-seo.mjs --directory public --apply'}},null,2)+'\n'));
 payload.set('START-HERE.html',Buffer.from(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Panel Base — start here</title><body style="max-width:720px;margin:48px auto;padding:20px;font:18px/1.6 system-ui"><h1>Your Panel Base installation</h1><p>Upload the contents of <b>public/</b> to a static web host, or upload the separate website ZIP to <a href="https://cloudflare.com/drop">Cloudflare Drop</a>. Claim the preview to keep it, then connect your domain.</p><p>For a local preview with Node, run <code>node serve.mjs</code> in this folder and open <a href="http://127.0.0.1:4180/">localhost:4180</a>. No dependency installation is needed.</p><p>Read <a href="README.md">README.md</a> and <a href="CUSTOMIZE.md">CUSTOMIZE.md</a> before editing. Opening public/index.html directly from your filesystem is not supported.</p><p>This is the browser program and editable source. Checkout, a general visual page builder and automatic updates are separate features.</p></body></html>\n`));
 const files=[...payload].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([path,bytes])=>({path,bytes:bytes.length,sha256:sha256(bytes)}));
 const contentHash=sha256(JSON.stringify({version,files}));
 const manifest={schemaVersion:1,product:'Panel Base',version,kind:'standalone-browser-kit',contentHash,baselineEntries:CHECKLIST.length,files};
 payload.set('manifest.json',Buffer.from(JSON.stringify(manifest,null,2)+'\n'));
 return {payload,publicFiles,manifest};
}

export async function buildRelease({sourceRoot=repository,outputRoot=join(repository,'releases')}={}){
 const {payload,publicFiles,manifest}=await collectPayload({sourceRoot});
 const name=`panel-base-${manifest.version}-${manifest.contentHash.slice(0,12)}`,directory=join(outputRoot,name);
 await mkdir(outputRoot,{recursive:true});
 try{await lstat(directory);await verifyRelease(directory);}catch(error){
  if(error.code!=='ENOENT')throw error;
  const staging=await mkdtemp(join(outputRoot,'.building-'));
  try{for(const [path,bytes]of payload){await mkdir(join(staging,posix.dirname(path)),{recursive:true});await writeFile(join(staging,path),bytes);}await verifyRelease(staging);await rename(staging,directory);}
  finally{await rm(staging,{recursive:true,force:true});}
 }
 const archives={starter:join(outputRoot,`${name}-starter.zip`),website:join(outputRoot,`${name}-website.zip`)};
 for(const [kind,files]of [['starter',payload],['website',publicFiles]]){
  const bytes=zipFiles(files),target=archives[kind];
  try{const existing=await readFile(target);if(!existing.equals(bytes))throw Error(`Existing archive differs from release: ${target}`);}
  catch(error){if(error.code!=='ENOENT')throw error;await writeFile(target,bytes,{flag:'wx'});}
 }
 const receipt={version:manifest.version,contentHash:manifest.contentHash,directory,publicFiles:publicFiles.size,files:manifest.files.length,archives};
 await writeFile(join(outputRoot,'latest.json'),JSON.stringify(receipt,null,2)+'\n');
 return receipt;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{console.log(JSON.stringify(await buildRelease(),null,2));}catch(error){console.error(error.message);process.exitCode=1;}
}
