/** Session-only item identities and version fences; provider confirmation cannot be undone by an old page. */
export function createQueueIndex(){
 const known=new Map(),confirmed=new Map();let visible=new Set();
 function merge(item){
  const old=known.get(item.id),floor=confirmed.get(item.id);
  if(old&&Number(old.version)>Number(item.version))return old;
  if(floor!==undefined&&Number(item.version)<=floor&&item.status!=='published'&&item.status!=='archived')return old;
  const value={...old,...structuredClone(item)};known.set(item.id,value);return value;
 }
 return Object.freeze({
  page(rows,{append=false}={}){if(!append)visible=new Set();for(const row of rows){const item=merge(row);if(item)visible.add(item.id);}return this.items();},
  apply(item){const value=merge(item);if(value)visible.add(value.id);return this.items();},
  published(id){const old=known.get(id);if(old){confirmed.set(id,Number(old.version)||0);known.set(id,{...old,status:'published'});}return this.items();},
  remove(id){visible.delete(id);const old=known.get(id);if(old){confirmed.set(id,Number(old.version)||0);known.set(id,{...old,status:'archived'});}return this.items();},
  items(){return [...visible].map(id=>known.get(id)).filter(item=>item&&!['published','archived'].includes(item.status));},
  clear(){known.clear();confirmed.clear();visible.clear();}
 });
}
