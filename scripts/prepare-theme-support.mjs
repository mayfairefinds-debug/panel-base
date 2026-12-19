import {readFile,writeFile,mkdir} from 'node:fs/promises';import {createHash} from 'node:crypto';
const pages={};for(const name of ['theme-guide.html','theme-support.html','theme-quick-start.html'])pages['/'+name]=await readFile(new URL('../deployment/theme-support/'+name,import.meta.url),'utf8');
const handler=await readFile(new URL('../deployment/theme-support-handler.mjs',import.meta.url),'utf8');
const worker=handler+'\nconst supportPages='+JSON.stringify(pages)+';\nexport default {fetch(request,env){return handleThemeSupport(request,env,supportPages)}};\n';
const config={accountId:process.env.CF_ACCOUNT_ID||'',zoneId:process.env.CF_ZONE_ID||'',workerName:'panel-base-theme-support',routes:['panel-base.site/theme-guide.html','panel-base.site/theme-support.html','panel-base.site/theme-quick-start.html','panel-base.site/api/theme-support']};
const metadata={main_module:'worker.mjs',compatibility_date:'2026-11-21',bindings:[{name:'SUPPORT_EMAIL',type:'send_email',destination_address:'support@panel-base.site'},{name:'SUPPORT_RECEIPTS',type:'send_email',allowed_sender_addresses:['support@panel-base.site']},{name:'SUPPORT_LIMITER',type:'ratelimit',namespace_id:'20261120',simple:{limit:3,period:60}}],observability:{enabled:true,head_sampling_rate:0.1,logs:{enabled:true,invocation_logs:true},traces:{enabled:true,head_sampling_rate:0.1}}};
const bundle={config,metadata,worker,sha256:createHash('sha256').update(worker).digest('hex'),published:false};
await mkdir(new URL('../.local/theme-support/',import.meta.url),{recursive:true});await writeFile(new URL('../.local/theme-support/prepared.json',import.meta.url),JSON.stringify(bundle));
console.log(JSON.stringify({worker:config.workerName,sha256:bundle.sha256,pages:Object.keys(pages),routes:config.routes,published:false}));
