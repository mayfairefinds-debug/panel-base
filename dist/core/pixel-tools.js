// Pixel drawing functions ported from the owner's SlippSprite (lib/geometry.js, lib/font.js,
// lib/transforms.js, config.js). Pure: no DOM, storage or document format knowledge.
// Points are {x,y}; results are clipped row-major indices unless noted.

/** Tool registry: one entry per Draw tool button. `key` is the SlippSprite shortcut. */
export const DRAW_TOOLS=Object.freeze([
 {id:'draw',title:'Draw',key:'d',kind:'stroke'},
 {id:'erase',title:'Erase',key:'e',kind:'stroke'},
 {id:'fill',title:'Fill',key:'f',kind:'click'},
 {id:'select',title:'Select',key:'s',kind:'select'},
 {id:'rect',title:'Rectangle',key:'r',kind:'shape'},
 {id:'circle',title:'Circle',key:'c',kind:'shape'},
 {id:'line',title:'Line',key:'l',kind:'shape'},
 {id:'tri',title:'Triangle',key:'t',kind:'shape'},
 {id:'text',title:'Text',key:'a',kind:'click'},
 {id:'pattern',title:'Pattern',key:'p',kind:'click'},
 {id:'wand',title:'Magic wand',key:'w',kind:'select'},
 {id:'pick',title:'Pick color',key:'i',kind:'click'},
].map(Object.freeze));

export const PATTERNS=Object.freeze([
 {id:'checker',label:'Checker',fn:(x,y)=>(x+y)%2===0},
 {id:'checker2',label:'Check 2x',fn:(x,y)=>(Math.floor(x/2)+Math.floor(y/2))%2===0},
 {id:'hstripe',label:'H-Stripe',fn:(x,y)=>y%2===0},
 {id:'vstripe',label:'V-Stripe',fn:(x,y)=>x%2===0},
 {id:'hstripe2',label:'H-Stripe 2',fn:(x,y)=>Math.floor(y/2)%2===0},
 {id:'vstripe2',label:'V-Stripe 2',fn:(x,y)=>Math.floor(x/2)%2===0},
 {id:'diag',label:'Diagonal',fn:(x,y)=>(x+y)%3===0},
 {id:'dots',label:'Dots',fn:(x,y)=>x%3===0&&y%3===0},
 {id:'grid4',label:'Grid 4',fn:(x,y)=>x%4===0||y%4===0},
 {id:'bricks',label:'Bricks',fn:(x,y)=>y%4===0||(x+(Math.floor(y/4)%2)*4)%8===0},
].map(Object.freeze));

export function bres(x0,y0,x1,y1){
 const p=[];let dx=Math.abs(x1-x0),dy=Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1,e=dx-dy;
 for(;;){p.push({x:x0,y:y0});if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>-dy){e-=dy;x0+=sx;}if(e2<dx){e+=dx;y0+=sy;}}
 return p;
}
/** Shift-constrain: lines snap to 0/45/90 degrees, other shapes to a square. */
export function constrain(sx,sy,ex,ey,tool){
 if(tool==='line'){
  const dx=ex-sx,dy=ey-sy,ad=Math.abs(dx),ay=Math.abs(dy);
  if(ad>ay*2)return {x:ex,y:sy};if(ay>ad*2)return {x:sx,y:ey};
  const d=Math.max(ad,ay);return {x:sx+d*(dx>=0?1:-1),y:sy+d*(dy>=0?1:-1)};
 }
 const dx=ex-sx,dy=ey-sy,s=Math.max(Math.abs(dx),Math.abs(dy));
 return {x:sx+(dx>=0?s:-s),y:sy+(dy>=0?s:-s)};
}
export function rectP(x0,y0,x1,y1,fill=false){
 const a=Math.min(x0,x1),b=Math.min(y0,y1),c=Math.max(x0,x1),d=Math.max(y0,y1),p=[];
 if(fill){for(let y=b;y<=d;y++)for(let x=a;x<=c;x++)p.push({x,y});}
 else{for(let x=a;x<=c;x++){p.push({x,y:b});p.push({x,y:d});}for(let y=b+1;y<d;y++){p.push({x:a,y});p.push({x:c,y});}}
 return p;
}
export function circP(x0,y0,x1,y1){
 const cx=(x0+x1)/2,cy=(y0+y1)/2,rx=Math.abs(x1-x0)/2,ry=Math.abs(y1-y0)/2;
 if(rx<.5&&ry<.5)return [{x:Math.round(cx),y:Math.round(cy)}];
 const s=new Set(),n=Math.max(Math.ceil(Math.PI*2*Math.max(rx,ry)),16);
 for(let i=0;i<=n;i++){const a=i/n*Math.PI*2;s.add(Math.round(cx+rx*Math.cos(a))+','+Math.round(cy+ry*Math.sin(a)));}
 return [...s].map(v=>{const [x,y]=v.split(',').map(Number);return {x,y};});
}
export function triP(x0,y0,x1,y1){
 const a=Math.min(x0,x1),c=Math.max(x0,x1),b=Math.min(y0,y1),d=Math.max(y0,y1),t=Math.round((a+c)/2);
 return [...bres(t,b,a,d),...bres(a,d,c,d),...bres(c,d,t,b)];
}
/** Outline points for a dragged shape tool, with optional Shift constraint. */
export function shapePoints(tool,start,end,{shift=false}={}){
 let e=end;if(shift)e=constrain(start.x,start.y,end.x,end.y,tool);
 if(tool==='rect')return rectP(start.x,start.y,e.x,e.y,false);
 if(tool==='circle')return circP(start.x,start.y,e.x,e.y);
 if(tool==='line')return bres(start.x,start.y,e.x,e.y);
 if(tool==='tri')return triP(start.x,start.y,e.x,e.y);
 throw Error('Unknown shape tool');
}
/** Connected same-value region (4-way). Returns indices; used by Fill and the magic wand. */
export function region(pixels,w,h,sx,sy){
 if(sx<0||sy<0||sx>=w||sy>=h)return [];
 const target=pixels[sy*w+sx],seen=new Uint8Array(w*h),out=[],stack=[[sx,sy]];
 while(stack.length){const [x,y]=stack.pop();if(x<0||x>=w||y<0||y>=h)continue;const i=y*w+x;if(seen[i]||pixels[i]!==target)continue;seen[i]=1;out.push(i);stack.push([x+1,y],[x-1,y],[x,y+1],[x,y-1]);}
 return out;
}
export const magicWand=region;

// 5×7 bitmap font from SlippSprite lib/font.js (character code → row bitmasks).
const FONT_ROWS={32:[0,0,0,0,0,0,0],33:[4,4,4,4,4,0,4],34:[10,10,0,0,0,0,0],35:[10,31,10,10,31,10,0],36:[4,15,20,14,5,30,4],37:[24,25,2,4,8,19,3],38:[12,18,12,13,18,13,0],39:[4,4,0,0,0,0,0],40:[2,4,8,8,8,4,2],41:[8,4,2,2,2,4,8],42:[0,4,21,14,21,4,0],43:[0,4,4,31,4,4,0],44:[0,0,0,0,0,4,8],45:[0,0,0,31,0,0,0],46:[0,0,0,0,0,0,4],47:[1,1,2,4,8,16,16],48:[14,17,19,21,25,17,14],49:[4,12,4,4,4,4,14],50:[14,17,1,6,8,16,31],51:[14,17,1,6,1,17,14],52:[2,6,10,18,31,2,2],53:[31,16,30,1,1,17,14],54:[6,8,16,30,17,17,14],55:[31,1,2,4,8,8,8],56:[14,17,17,14,17,17,14],57:[14,17,17,15,1,2,12],58:[0,0,4,0,0,4,0],59:[0,0,4,0,0,4,8],60:[1,2,4,8,4,2,1],61:[0,0,31,0,31,0,0],62:[16,8,4,2,4,8,16],63:[14,17,1,2,4,0,4],64:[14,17,23,21,23,16,14],65:[14,17,17,31,17,17,17],66:[30,17,17,30,17,17,30],67:[14,17,16,16,16,17,14],68:[30,17,17,17,17,17,30],69:[31,16,16,30,16,16,31],70:[31,16,16,30,16,16,16],71:[14,17,16,19,17,17,15],72:[17,17,17,31,17,17,17],73:[14,4,4,4,4,4,14],74:[7,2,2,2,2,18,12],75:[17,18,20,24,20,18,17],76:[16,16,16,16,16,16,31],77:[17,27,21,17,17,17,17],78:[17,25,21,19,17,17,17],79:[14,17,17,17,17,17,14],80:[30,17,17,30,16,16,16],81:[14,17,17,17,21,18,13],82:[30,17,17,30,20,18,17],83:[14,17,16,14,1,17,14],84:[31,4,4,4,4,4,4],85:[17,17,17,17,17,17,14],86:[17,17,17,17,10,10,4],87:[17,17,17,17,21,27,17],88:[17,17,10,4,10,17,17],89:[17,17,10,4,4,4,4],90:[31,1,2,4,8,16,31],91:[14,8,8,8,8,8,14],92:[16,16,8,4,2,1,1],93:[14,2,2,2,2,2,14],94:[4,10,17,0,0,0,0],95:[0,0,0,0,0,0,31],96:[8,4,0,0,0,0,0],97:[0,0,14,1,15,17,15],98:[16,16,30,17,17,17,30],99:[0,0,14,17,16,17,14],100:[1,1,15,17,17,17,15],101:[0,0,14,17,31,16,14],102:[6,9,8,28,8,8,8],103:[0,0,15,17,15,1,14],104:[16,16,30,17,17,17,17],105:[4,0,12,4,4,4,14],106:[2,0,6,2,2,18,12],107:[16,16,18,20,24,20,18],108:[12,4,4,4,4,4,14],109:[0,0,26,21,21,21,21],110:[0,0,30,17,17,17,17],111:[0,0,14,17,17,17,14],112:[0,0,30,17,30,16,16],113:[0,0,15,17,15,1,1],114:[0,0,22,25,16,16,16],115:[0,0,15,16,14,1,30],116:[8,8,28,8,8,9,6],117:[0,0,17,17,17,17,15],118:[0,0,17,17,17,10,4],119:[0,0,17,17,21,21,10],120:[0,0,17,10,4,10,17],121:[0,0,17,17,15,1,14],122:[0,0,31,2,4,8,31]};
/** Points for `text` in the 5×7 font, top-left at (sx,sy); 6px advance per character. */
export function textPoints(str,sx,sy){
 const p=[];let cx=sx;
 for(const ch of String(str).slice(0,200)){
  const rows=FONT_ROWS[ch.charCodeAt(0)];
  if(rows)for(let r=0;r<7;r++)for(let c=0;c<5;c++)if((rows[r]>>(4-c))&1)p.push({x:cx+c,y:sy+r});
  cx+=6;
 }
 return p;
}
export function patternPoints(patternId,w,h){
 const pat=PATTERNS.find(p=>p.id===patternId);if(!pat)throw Error('Unknown pattern');
 const p=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pat.fn(x,y))p.push({x,y});return p;
}
/** Square brush footprint centred on each point (size 1 = single pixel). Returns clipped unique indices. */
export function stamp(points,size,w,h){
 const n=Math.max(1,Math.min(64,Math.floor(size)||1)),lo=-Math.floor((n-1)/2),seen=new Set();
 for(const {x,y} of points)for(let dy=0;dy<n;dy++)for(let dx=0;dx<n;dx++){const px=x+lo+dx,py=y+lo+dy;if(px>=0&&py>=0&&px<w&&py<h)seen.add(py*w+px);}
 return [...seen];
}
/** Connected stroke: Bresenham between consecutive points. */
export function strokePoints(points){
 const out=[];for(let i=0;i<points.length;i++){const a=points[Math.max(0,i-1)],b=points[i];out.push(...bres(a.x,a.y,b.x,b.y));}return out;
}
export function shiftPixels(pixels,w,h,dx,dy){
 const n=Array(w*h).fill(0);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const nx=x+dx,ny=y+dy;if(nx>=0&&nx<w&&ny>=0&&ny<h)n[ny*w+nx]=pixels[y*w+x];}
 return n;
}
/** Selection helpers: a selection is a sorted unique index list. */
export const rectIndices=(a,b,w,h)=>stamp(rectP(a.x,a.y,b.x,b.y,true),1,w,h).sort((p,q)=>p-q);
export function selectionBounds(indices,w){
 if(!indices.length)return null;let x0=Infinity,y0=Infinity,x1=-1,y1=-1;
 for(const i of indices){const x=i%w,y=Math.floor(i/w);x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
 return {x:x0,y:y0,width:x1-x0+1,height:y1-y0+1};
}
/** Copy the selected (or all non-transparent) pixels as offsets from their top-left. */
export function copyPixels(pixels,w,h,indices=null){
 const src=indices??pixels.map((_,i)=>i),cells=src.filter(i=>pixels[i]!==0);
 if(!cells.length)return null;const b=selectionBounds(cells,w);
 return {width:b.width,height:b.height,pixels:cells.map(i=>({dx:i%w-b.x,dy:Math.floor(i/w)-b.y,v:pixels[i]}))};
}
export function pasteCells(clip,x,y,w,h){
 const out=[];for(const {dx,dy,v} of clip.pixels){const px=x+dx,py=y+dy;if(px>=0&&py>=0&&px<w&&py<h)out.push([py*w+px,v]);}return out;
}
/** Convert #rrggbb to packed 0xRRGGBBAA and back. */
export const hexToRGBA=hex=>((parseInt(String(hex).slice(1,7),16)*256)+255)>>>0;
export const rgbaToHex=v=>'#'+(v>>>8).toString(16).padStart(6,'0');
