const escapeSupport = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const supportResponse = (body, status = 200) => new Response(body, {status, headers: {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"}});
const bodyLimit = 5 * 1024 * 1024;
function screenshotType(bytes) {
  if ([137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n)) return ['image/png','png'];
  if (bytes[0]===255 && bytes[1]===216 && bytes[2]===255) return ['image/jpeg','jpg'];
  if (new TextDecoder().decode(bytes.slice(0,4))==='RIFF' && new TextDecoder().decode(bytes.slice(8,12))==='WEBP') return ['image/webp','webp'];
  return null;
}
function base64(bytes) {let text='';for(let i=0;i<bytes.length;i+=16384)text+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(text);}
export async function handleThemeSupport(request, env, pages) {
  const url = new URL(request.url);
  if (['GET','HEAD'].includes(request.method)) {
    const content = pages[url.pathname]?.replace(/{{(?:name|email|store|version|message)}}/g,'');
    if (!content) return supportResponse('Page not found.',404);
    const response = supportResponse(content);
    return request.method === 'HEAD' ? new Response(null,{status:response.status,headers:response.headers}) : response;
  }
  if (request.method !== 'POST' || url.pathname !== '/api/theme-support') return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}});
  if (url.origin !== 'https://panel-base.site' || request.headers.get('Origin') !== url.origin) return supportResponse('Please send the form from panel-base.site.',403);
  const contentType=request.headers.get('Content-Type')||'';
  if (!contentType.startsWith('application/x-www-form-urlencoded') && !contentType.startsWith('multipart/form-data;')) return supportResponse('Unsupported form format.',415);
  if (Number(request.headers.get('Content-Length')) > bodyLimit) return supportResponse('Message is too large. Use up to two screenshots, 2 MiB each.',413);
  const reader = request.body?.getReader();if (!reader) return supportResponse('A message is required.',400);
  const chunks=[];let length=0;
  while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>bodyLimit){await reader.cancel();return supportResponse('Message is too large. Use up to two screenshots, 2 MiB each.',413);}chunks.push(value);}
  const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  let fields;
  try {fields=await new Response(bytes,{headers:{'Content-Type':contentType}}).formData();} catch {return supportResponse('The form could not be read. Please return to the support page and try again.',400);}
  const names=['name','email','store','version','message'];
  const values=Object.fromEntries(names.map(name=>[name,typeof fields.get(name)==='string'?fields.get(name).trim():'']));
  const page=(message,status)=>{
    let html=pages['/theme-support.html'].replace('<!-- SUPPORT_STATUS -->','<p role="alert">'+escapeSupport(message)+'</p>');
    for(const [key,value] of Object.entries(values)) html=html.replace('{{'+key+'}}',escapeSupport(value));
    return supportResponse(html,status);
  };
  let validStore=true;if(values.store){try{const u=new URL(values.store);validStore=['https:','http:'].includes(u.protocol)&&!!u.hostname&&!u.username&&!u.password;}catch{validStore=false;}}
  if (names.some(name=>fields.getAll(name).length>1) || fields.get('website') || values.name.length<1 || values.name.length>100 || !/^[^\s@\r\n]+@[^\s@\r\n]+\.[^\s@\r\n]+$/.test(values.email) || values.email.length>254 || values.message.length<10 || values.message.length>4000 || values.store.length>200 || !validStore || values.version.length>30) return page('Please check the fields. Include your name, a valid email, a full shop URL if supplied, and a message between 10 and 4,000 characters. Select screenshots again after correcting the form.',400);
  const files=fields.getAll('screenshots').filter(file=>typeof file!=='string'&&file.size>0);
  if(files.length>2 || files.some(file=>file.size>2*1024*1024))return page('Choose up to two screenshots, no larger than 2 MiB each. Select your images again.',400);
  const attachments=[];
  for(const file of files){const bytes=new Uint8Array(await file.arrayBuffer()),type=screenshotType(bytes);if(!type||file.type!==type[0])return page('Screenshots must be PNG, JPEG or WebP images. Select your images again.',400);attachments.push({filename:'screenshot-'+(attachments.length+1)+'.'+type[1],type:type[0],disposition:'attachment',content:base64(bytes)});}
  if (!env.SUPPORT_EMAIL || !env.SUPPORT_LIMITER || !env.SUPPORT_RECEIPTS) return page('The form is temporarily unavailable. Email support@panel-base.site instead.',503);
  try {
    const ipLimit=await env.SUPPORT_LIMITER.limit({key:'ip:'+(request.headers.get('CF-Connecting-IP')||'unknown')});
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(values.email.toLowerCase()));
    const emailLimit=await env.SUPPORT_LIMITER.limit({key:'email:'+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')});
    if (!ipLimit.success || !emailLimit.success) return page('Please wait a minute before trying again, or email support@panel-base.site. Select screenshots again if you retry.',429);
    const reference=crypto.randomUUID();
    const text='Panel Base theme support\nReference: '+reference+'\n\nName: '+values.name+'\nReply email: '+values.email+'\nStore: '+values.store+'\nTheme version: '+values.version+'\n\n'+values.message;
    const result=await env.SUPPORT_EMAIL.send({from:{email:'support@panel-base.site',name:'Panel Base support'},to:'mayfairefinds@gmail.com',replyTo:values.email,subject:'Panel Base theme support request '+reference,text,html:'<pre>'+escapeSupport(text)+'</pre>',attachments});
    if (!result?.messageId) throw Error('No provider acceptance');
    let receiptAccepted=false;
    try {
      const receiptText='We received your Panel Base theme support request.\nReference: '+reference+'\n\nWe reply to theme-support requests within two business days. Critical theme bugs are treated as urgent.\n\nWhile you wait, the guide is at https://panel-base.site/theme-guide.html and the beginner walkthrough is at https://panel-base.site/theme-quick-start.html.\n\nReply to this email if you need to add information. Never send passwords, access tokens or private customer/payment details.';
      const receipt=await env.SUPPORT_RECEIPTS.send({from:{email:'support@panel-base.site',name:'Panel Base support'},to:values.email,replyTo:'support@panel-base.site',subject:'We received your Panel Base support request',text:receiptText,html:'<p>'+escapeSupport(receiptText).replaceAll('\n','<br>')+'</p>'});receiptAccepted=!!receipt?.messageId;
    } catch {}
    return supportResponse('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Message submitted · Panel Base</title><body style="font:18px/1.6 system-ui;max-width:700px;margin:60px auto;padding:24px"><main><h1>Thanks for getting in touch.</h1><p>Your message was accepted for delivery to Panel Base support.</p><p>Reference: '+escapeSupport(reference)+'</p><p>'+ (receiptAccepted?'An automatic receipt was accepted for delivery to your reply email. Check your spam folder if it does not arrive.':'Your request was submitted, but the automatic receipt could not be sent. You do not need to submit the request again. Keep this reference if you contact us.')+'</p><p>We reply within two business days.</p><p><a href="/theme-guide.html">Return to the theme guide</a> · <a href="/theme-quick-start.html">Start with the beginner walkthrough</a></p></main></body></html>');
  } catch {return page('Your message could not be submitted. Your text is kept below so you can retry, or email support@panel-base.site. Select screenshots again if you retry.',502);}
}
