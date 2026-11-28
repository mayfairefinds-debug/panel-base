// Fictional domain configurations. The builder has no deck, shopping or inventory rules.
export const COLLECTION_BUILDER_EXAMPLES=Object.freeze(Object.fromEntries([
 ['card','Example deck draft',['River Guardian','Dawn Sentinel','Forest Guide']],
 ['jewelry','Shopping list draft',['Silver chain','Oval pendant','Glass bead']],
 ['equipment','Equipment parts draft',['Torque driver','Socket set','Grip sleeve']],
].map(([id,label,names])=>[id,{
 label,sourceRevision:`${id}-fixture-1`,
 measures:[{key:'cost',label:'Supplied cost'},{key:'weight',label:'Weight'}],
 items:names.map((name,index)=>({id:`${id}-${index+1}`,label:name,values:{
  cost:{value:id==='jewelry'&&index===1?null:[2.5,4,1][index],currency:id==='equipment'&&index===1?'EUR':'USD'},
  weight:{value:[10,20,5][index],unit:'g'},
 }})),
 entries:[{id:`${id}-1`,quantity:1}],
 constraints:id==='card'?[
  {id:'example-size',label:'Example unit limit',metric:'units',max:6,mode:'block'},
  {id:'example-copies',label:'Example copies per source',metric:'per-item',max:4,mode:'block'},
 ]:[{id:'example-budget',label:'Suggested USD budget',metric:'measure',key:'cost',currency:'USD',max:8}],
}])));
