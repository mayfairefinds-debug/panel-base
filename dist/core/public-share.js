const object=(value,keys)=>{if(!value||![Object.prototype,null].includes(Object.getPrototypeOf(value))||Object.keys(value).some(key=>!keys.includes(key)))throw new TypeError('Use only explicit public sharing fields');};
const text=(value,max)=>{if(typeof value!=='string'||value.length>max||/[\u0000-\u001f\u007f]/.test(value))throw new TypeError('Invalid public sharing text');return value;};
export function shareURL(value){
 text(value,2048);const url=new URL(value);
 if(url.protocol!=='https:'||url.username||url.password)throw new TypeError('Public sharing requires an absolute HTTPS URL without credentials');
 return url.href;
}
/** Hosts supply an explicitly public canonical URL; no record/view serialization. */
export function publicShare(input){
 object(input,['url','title','text','image','destinations','facebookAppId']);
 const destinations=input.destinations??[];
 if(!Array.isArray(destinations)||destinations.length>3||new Set(destinations).size!==destinations.length||destinations.some(id=>!['pinterest','facebook','email'].includes(id)))throw new TypeError('Unknown or duplicate sharing destination');
 const facebookAppId=input.facebookAppId??null;
 if(facebookAppId!==null&&(typeof facebookAppId!=='string'||!/^\d{1,40}$/.test(facebookAppId)))throw new TypeError('Use a public numeric Facebook app ID');
 return Object.freeze({url:shareURL(input.url),title:text(input.title??'',200),text:text(input.text??'',2000),image:input.image==null?null:shareURL(input.image),destinations:Object.freeze([...destinations]),facebookAppId});
}
export function shareDestination(source,id){
 const config=publicShare(source);
 if(!config.destinations.includes(id))throw new TypeError('Sharing destination is not enabled');
 const make=(base,params)=>{const url=new URL(base);for(const [key,value]of Object.entries(params))url.searchParams.set(key,value);return url.href;};
 if(id==='pinterest')return config.image?make('https://www.pinterest.com/pin/create/button/',{url:config.url,media:config.image,description:config.text||config.title}):null;
 if(id==='facebook')return config.facebookAppId?make('https://www.facebook.com/dialog/share',{app_id:config.facebookAppId,display:'page',href:config.url,redirect_uri:config.url}):null;
 return 'mailto:?'+new URLSearchParams({subject:config.title,body:[config.text,config.url].filter(Boolean).join('\n')});
}
