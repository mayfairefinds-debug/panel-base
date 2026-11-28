// Fictional mapped projections. Source field names and domain terminology belong here.
export const RECORD_COMPARISON_EXAMPLES=Object.freeze(Object.fromEntries([
 ['card','Card records',['River Guardian','Dawn Sentinel']],
 ['jewelry','Jewelry records',['Oval pendant','Round pendant']],
 ['equipment','Equipment records',['Torque driver','Socket driver']],
].map(([domain,label,names])=>[domain,{
 label,fields:[
  {id:'name',label:'Name'},{id:'kind',label:'Category',caseSensitive:false},
  {id:'amount',label:'Supplied amount'},{id:'weight',label:'Weight'},
  {id:'available',label:'Supplied availability'},{id:'asOf',label:'Snapshot instant'},
  {id:'notes',label:'Notes'},{id:'verified',label:'Supplied verification'},
 ],records:names.map((name,index)=>({id:`${domain}-compare-${index+1}`,label:name,
  mapping:Object.fromEntries(['name','kind','amount','weight','available','asOf','notes','verified'].map(key=>[key,`${index?'other':'source'}_${key}`])),
  values:Object.fromEntries(Object.entries({
   name:{type:'text',value:name},kind:{type:'text',value:index?'EXAMPLE':'example'},
   amount:{type:'number',value:index?12:10,currency:'USD'},
   weight:{type:'number',value:index?1:1000,unit:index?'kg':'g'},
   available:{type:'boolean',value:false},
   asOf:{type:'date',value:index?'2026-11-27T07:00:00-05:00':'2026-11-27T12:00:00Z'},
   notes:{type:'text',value:''},verified:{type:'boolean',value:null},
  }).map(([key,value])=>[`${index?'other':'source'}_${key}`,value])),imageIds:[],
 })),images:[],
}])));
