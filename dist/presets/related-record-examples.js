// Explicit fictional links/order/reasons; no recommendation discovery or scoring.
export const RELATED_RECORD_EXAMPLES=Object.freeze(Object.fromEntries([
 ['card','Supplied card relationships',['River Guardian','Dawn Sentinel','Forest Guide']],
 ['jewelry','Supplied jewelry relationships',['Silver chain','Oval pendant','Glass bead']],
 ['equipment','Supplied equipment relationships',['Torque driver','Socket set','Grip sleeve']],
].map(([domain,label,names])=>[domain,{
 label,sourceId:`${domain}-1`,records:names.map((name,index)=>({id:`${domain}-${index+1}`,label:name,summary:`Fictional supplied ${domain} record ${index+1}.`})),
 relationships:[
  {sourceId:`${domain}-1`,targetId:`${domain}-2`,reason:'Included in the supplied companion list',rank:2},
  {sourceId:`${domain}-1`,targetId:`${domain}-3`,reason:'Explicitly linked by the source',rank:1},
  {sourceId:`${domain}-1`,targetId:`${domain}-2`,reason:'Additional supplied relationship evidence',rank:0},
  {sourceId:`${domain}-1`,targetId:`${domain}-1`,reason:'Self-link excluded from related targets'},
  {sourceId:`${domain}-1`,targetId:`${domain}-unknown`,reason:'Referenced record not supplied'},
  {sourceId:`${domain}-2`,targetId:`${domain}-1`,reason:'Explicit reciprocal relationship'},
 ],
}])));
