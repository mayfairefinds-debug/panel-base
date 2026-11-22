const validId=value=>typeof value==='string'&&/^[a-zA-Z][\w-]{0,99}$/.test(value);
/** Group membership and optional spatial constraints; no content/data semantics. */
export function panelGroups(value=[]){
 if(!Array.isArray(value)||value.length>100)throw new TypeError('Use up to 100 panel groups');
 const ids=new Set();const groups=value.map(raw=>{
  if(!raw||!validId(raw.id)||ids.has(raw.id)||typeof raw.label!=='string'||!raw.label.trim()||raw.label.length>100||!Array.isArray(raw.members)||!raw.members.length||raw.members.length>100||raw.members.some(id=>!validId(id))||new Set(raw.members).size!==raw.members.length)throw new TypeError('Groups require a unique ID, name and panel IDs');
  ids.add(raw.id);const attachment=['row','column'].includes(raw.attachment)?raw.attachment:'none';
  const presentation=raw.presentation==='tabs'?'tabs':'separate';
  const group={id:raw.id,label:raw.label.trim(),members:[...raw.members],locked:presentation==='tabs'?false:raw.locked===true||attachment!=='none',attachment:presentation==='tabs'?'none':attachment};
  if(presentation==='tabs'){group.presentation='tabs';group.active=raw.members.includes(raw.active)?raw.active:raw.members[0];}
  return group;
 });
 for(const group of groups.filter(group=>group.presentation==='tabs'))for(const other of groups)if(other!==group&&(other.presentation==='tabs'||other.locked)&&group.members.some(id=>other.members.includes(id)))throw new TypeError('A tabbed panel cannot belong to another tabbed or spatially locked group');
 return groups;
}
export function linkedPanels(groups,start){
 const result=new Set([start]);let changed=true;while(changed){changed=false;for(const group of groups)if(group.locked&&group.members.some(id=>result.has(id)))for(const id of group.members)if(!result.has(id)){result.add(id);changed=true;}}
 return [...result];
}
export function groupDelta(rects,dx,dy,{width,height,top=0}){
 if(!rects.length||![width,height,top,dx,dy,...rects.flatMap(r=>[r.x,r.y,r.width,r.height])].every(Number.isFinite))throw new TypeError('Finite group bounds required');
 const left=Math.min(...rects.map(r=>r.x)),right=Math.max(...rects.map(r=>r.x+r.width)),upper=Math.min(...rects.map(r=>r.y)),bottom=Math.max(...rects.map(r=>r.y+r.height));
 return {x:Math.max(-left,Math.min(dx,width-right)),y:Math.max(top-upper,Math.min(dy,height-bottom))};
}
/** Attach in rows/columns, wrapping within the owner instead of shrinking panels. */
export function attachedPositions(rects,{width,height,top=0,direction='row',gap=0}){
 if(!rects.length||!['row','column'].includes(direction)||![width,height,top,gap,...rects.flatMap(r=>[r.width,r.height])].every(Number.isFinite))throw new TypeError('Finite attachment bounds required');
 const row=direction==='row',available=row?width:height-top,output=[];let along=0,cross=0,depth=0;
 for(const rect of rects){const length=row?rect.width:rect.height,thickness=row?rect.height:rect.width;if(length>available)throw Error('Resize the panels to fit this attachment');if(along&&along+length>available){cross+=depth+gap;along=0;depth=0;}output.push({x:row?along:cross,y:top+(row?cross:along)});along+=length+gap;depth=Math.max(depth,thickness);}
 const totalWidth=Math.max(...output.map((p,i)=>p.x+rects[i].width)),totalHeight=Math.max(...output.map((p,i)=>p.y+rects[i].height));
 if(totalWidth>width||totalHeight>height)throw Error('These panels do not fit together. Resize them or choose another attachment');
 const x=Math.max(0,Math.min(rects[0].x,width-totalWidth)),y=Math.max(0,Math.min(rects[0].y-top,height-totalHeight));return output.map(p=>({x:p.x+x,y:p.y+y}));
}
