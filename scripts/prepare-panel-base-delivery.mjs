// Preparation only: contains public source and non-secret binding metadata.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const config=JSON.parse(await readFile(new URL('deployment/panel-base-delivery.json',root),'utf8'));
const modules={};
for(const [name,path] of [['worker.mjs','deployment/panel-base-delivery.mjs'],['panel-base-download.mjs','deployment/panel-base-download.mjs']])modules[name]=await readFile(new URL(path,root),'utf8');
const metadata={main_module:'worker.mjs',compatibility_date:'2026-11-22',keep_bindings:['secret_text'],bindings:[
 {name:'RELEASES',type:'r2_bucket',bucket_name:config.bucketName},
 {name:'ACCESS',type:'d1',database_id:config.databaseId},
 {name:'DELIVERY_EMAIL',type:'send_email',allowed_sender_addresses:['downloads@panel-base.site']},
 {name:'DELIVERY_ENABLED',type:'plain_text',text:config.deliveryEnabled?'1':'0'},
],observability:{enabled:true,head_sampling_rate:0.1,redact_query_string:true,logs:{enabled:true,invocation_logs:true},traces:{enabled:true,head_sampling_rate:0.1}}};
const bundle={config,metadata,modules,schema:await readFile(new URL('deployment/panel-base-delivery.sql',root),'utf8'),routes:['panel-base.site/downloads/panel-base-starter.zip','panel-base.site/api/panel-base/delivery/*']};
const directory=new URL('.local/download/',root);await mkdir(directory,{recursive:true});await writeFile(new URL('delivery-prepared.json',directory),JSON.stringify(bundle));
console.log(JSON.stringify({prepared:new URL('delivery-prepared.json',directory).pathname,worker:config.workerName,enabled:config.deliveryEnabled,modules:Object.keys(modules)},null,2));
