export const showStatuses=Object.freeze(['scheduled','live','stopped','ended','cancelled']);
export function showListInput(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['status','cursor'].includes(k)))throw new Error('Choose a show status and page.');
 const status=value.status??'scheduled',cursor=value.cursor??null;
 if(!showStatuses.includes(status)||cursor!==null&&(typeof cursor!=='string'||cursor.length>2048||!cursor))throw new Error('Invalid show page.');
 return {status,cursor};
}
function link(value){try{const url=new URL(value);if(url.protocol==='https:'&&['www.whatnot.com','whatnot.com'].includes(url.hostname)&&!url.username&&!url.password&&(!url.port||url.port==='443'))return url.href;}catch{}return null;}
function date(value){if(value===null||value===undefined)return null;if(typeof value!=='string'||value.length>50||!Number.isFinite(Date.parse(value)))throw new Error('Whatnot returned an invalid show date.');return value;}
export function showListResult(value,input){
 if(!value||!Array.isArray(value.data)||value.data.length>20)throw new Error('Whatnot returned an invalid show page.');
 const ids=new Set();const shows=value.data.map(row=>{
  if(!row||typeof row.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(row.id)||ids.has(row.id)||typeof row.title!=='string'||row.title.length>1000||!showStatuses.includes(row.status))throw new Error('Whatnot returned an invalid show.');
  ids.add(row.id);return {id:row.id,title:row.title,status:row.status,scheduledStartAt:date(row.scheduled_start_at),url:link(row.url)};
 });
 const nextCursor=value.next_cursor??null;
 if(nextCursor!==null&&(typeof nextCursor!=='string'||!nextCursor||nextCursor.length>2048||nextCursor===input.cursor))throw new Error('Whatnot returned an invalid next page.');
 return {shows,nextCursor};
}
export async function readWhatnotShows({accessToken,input,authorize,fetch:request=globalThis.fetch}){
 const normalized=showListInput(input);await authorize();
 const url=new URL('https://api.whatnot.com/seller-api/rest/v2/shows');url.searchParams.set('status',normalized.status);url.searchParams.set('limit','20');url.searchParams.set('reverse','false');if(normalized.cursor)url.searchParams.set('cursor',normalized.cursor);
 let response;
 try{response=await request(url,{headers:{Authorization:`Bearer ${accessToken}`,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(20000)});}catch{throw Object.assign(new Error('Could not reach Whatnot. Retry when connected.'),{status:502});}
 if(!response.ok){const status=response.status;throw Object.assign(new Error(status===401?'Whatnot token expired or was revoked. Reconnect in API & connectors.':status===403?'This Whatnot token needs read:shows permission. Update it in API & connectors.':status===429?'Whatnot is limiting requests. Wait before refreshing again.':'Whatnot could not load this show page. Try refreshing.'),{status:[401,403,429].includes(status)?status:502});}
 // Bound response size before parsing; raw provider details never reach the UI.
 const reader=response.body?.getReader();let size=0,parts=[];
 if(!reader)throw new Error('Whatnot returned an empty response.');
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1024*1024){await reader.cancel();throw new Error('Whatnot returned an oversized show page.');}parts.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
 let data;try{data=JSON.parse(new TextDecoder().decode(bytes));}catch{throw new Error('Whatnot returned an unreadable show page.');}
 const result=showListResult(data,normalized);await authorize();return result;
}
