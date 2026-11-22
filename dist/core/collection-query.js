const normalized=value=>String(value??'').toLocaleLowerCase();
export function collectionTerm(text,fields){
 const raw=String(text).trim();if(!raw||raw.length>300)throw Error('Enter up to 300 characters from these records.');
 const colon=raw.indexOf(':');let key=null,value=raw;
 if(colon>0){const name=normalized(raw.slice(0,colon).trim()),field=fields.find(f=>normalized(f.key)===name||normalized(f.label)===name);if(!field)throw Error('Choose a field from this collection.');key=field.key;value=raw.slice(colon+1).trim();}
 if(!value)throw Error('Enter a field value.');return {key,value,label:key?`${fields.find(f=>f.key===key).label}: ${value}`:value};
}
export function matchesTerm(row,term,fields){return fields.filter(f=>term.key===null||term.key===f.key).some(f=>normalized(f.search?f.search(row):row[f.key]).includes(normalized(term.value)));}
export function collectionRows(rows,fields,{terms=[],sort,direction='asc'}={}){
 let result=rows.filter(row=>terms.every(term=>matchesTerm(row,term,fields)));
 if(sort&&fields.some(f=>f.key===sort))result=result.toSorted((a,b)=>{const x=a[sort],y=b[sort];if(x==null)return y==null?0:1;if(y==null)return -1;const order=typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),undefined,{numeric:true});return direction==='desc'?-order:order;});
 return result;
}
