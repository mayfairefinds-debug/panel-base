export const detailFields={metalTestScope:{label:'Part tested (if partial)',help:'For example: end caps only; cable untested',kind:'text'},materials:{label:'Materials / stones',help:'Your supplier names or confirmed material',kind:'text'},markings:{label:'Exact stamp',help:'Transcribe what you can read',kind:'text'},length:{label:'Length / circumference (cm)',kind:'decimal'},width:{label:'Width (mm)',kind:'decimal'},beadSize:{label:'Bead size (mm)',kind:'decimal'},beadCount:{label:'Bead count',kind:'count'},construction:{label:'Construction',help:'Silk, copper, hand-knotted, clasp…',kind:'text'},metalTest:{label:'Material test',kind:'test'},condition:{label:'Condition / wear',kind:'text'}};
export const materialTests=['Gold acid: passes 10k','Gold acid: passes 14k','Gold acid: passes 18k','Gold acid: failed','Silver acid: positive','Silver acid: negative','Inconclusive'];
export const intakeFormFields={magnet:{label:'Magnet test'},metalTest:detailFields.metalTest,metalTestScope:detailFields.metalTestScope,name:{label:'Item name'},quantity:{label:'Quantity'},size:{label:'Size'},notes:{label:'Markings or notes'},storage:{label:'Storage location'},origin:{label:'Item source'},...detailFields};
export const defaultEntryFields=['magnet','metalTest'];
export const itemSources={unknown:'Not specified',resale:'Resale / auction find',antique_store:'Antique store',seller_made:'I made this'};
export const conditionOptions=['New with tags','New without tags','Like new','Good','Fair','Poor','For parts / repair'];
export const itemTypes={auto:{label:'Auto',fields:[]},ring:{label:'Ring',fields:['materials','markings','metalTest','condition']},necklace:{label:'Necklace',fields:['length','beadSize','beadCount','materials','construction','metalTest']},bracelet:{label:'Bracelet',fields:['length','beadSize','beadCount','materials','construction','metalTest']},anklet:{label:'Anklet',fields:['length','materials','construction','metalTest']},armlet:{label:'Armlet',fields:['length','width','materials','construction','metalTest']},earrings:{label:'Earrings',fields:['length','materials','markings','metalTest']},brooch:{label:'Brooch',fields:['width','materials','markings','metalTest','condition']},pendant:{label:'Pendant',fields:['length','width','materials','markings','metalTest']},loose_stone:{label:'Loose stone',fields:['width','materials','metalTest','condition']},other:{label:'Other',fields:['length','width','materials','construction','condition']}};
export function typeOptions(value={}){
 const custom=Array.isArray(value.custom)?value.custom.filter(t=>t&&/^custom_[a-z0-9]{1,20}$/.test(t.id)&&typeof t.label==='string'&&t.label.trim()).slice(0,8).map(t=>({id:t.id,label:t.label.trim().slice(0,35),category:typeof t.category==='string'&&t.category.trim()?t.category.trim().slice(0,35):t.label.trim().slice(0,35),fields:[...new Set((Array.isArray(t.fields)?t.fields:[]).filter(f=>detailFields[f]))],bin:typeof t.bin==='string'?t.bin.trim().slice(0,120):''})):[];
 const all={...itemTypes,...Object.fromEntries(custom.map(t=>[t.id,t]))};
 const enabled=['auto',...custom.map(t=>t.id)];
 const profiles=Object.fromEntries(Object.keys(all).map(k=>[k,{fields:Array.isArray(value.profiles?.[k]?.fields)?[...new Set(value.profiles[k].fields.filter(f=>detailFields[f]))]:all[k].fields,bin:typeof value.profiles?.[k]?.bin==='string'?value.profiles[k].bin.trim().slice(0,120):all[k].bin||'',defaults:Object.fromEntries(['origin','beadSize','beadCount','construction'].filter(f=>typeof value.profiles?.[k]?.defaults?.[f]==='string').map(f=>[f,value.profiles[k].defaults[f].trim().slice(0,f==='construction'?1500:100)]))}]));
 for(const profile of Object.keys(profiles))profiles[profile].entryFields=Array.isArray(value.profiles?.[profile]?.entryFields)?[...new Set(value.profiles[profile].entryFields.filter(f=>Object.hasOwn(intakeFormFields,f)))]:[...defaultEntryFields];
 return {enabled,lastType:enabled.includes(value.lastType)?value.lastType:'auto',custom,profiles};
}
export function typeCatalog(config){return {...itemTypes,...Object.fromEntries((config.custom||[]).map(t=>[t.id,t]))};}
export function profileDefaults(config,type){return {...typeOptions(config).profiles[type]?.defaults};}
export function pricingDetails(draft){
 const type=draft.itemType||'auto',data=draft.typeDetails?.[type]||{},result={};
 for(const key of Object.keys(detailFields)){if(typeof data[key]==='string'&&data[key].trim())result[key]=data[key].trim().slice(0,key==='construction'?1500:500);}
 if(result.metalTest&&!materialTests.includes(result.metalTest))delete result.metalTest;
 for(const key of ['length','width','beadSize'])if(result[key]?.startsWith('.'))result[key]='0'+result[key];
 if(data.origin&&Object.hasOwn(itemSources,data.origin))result.origin=data.origin;
 return result;
}
