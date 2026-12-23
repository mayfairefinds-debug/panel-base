export const RESIZE_EDGES=Object.freeze(['n','ne','e','se','s','sw','w','nw']);

/** Owner-relative configuration. Dimensions remain requested values, never clamped state. */
export function flyoutPlacement(value = {}) {
 const plain=(object,keys)=>{if(!object||![Object.prototype,null].includes(Object.getPrototypeOf(object))||Object.keys(object).some(key=>!keys.includes(key)))throw new TypeError('Invalid flyout placement');};
 plain(value,['edge','direction','span','align','offset','depth']);
 const {edge='right',direction='outward',span='full',align='start',offset=0,depth=280}=value;
 if(!['left','right','top','bottom'].includes(edge)||!['inward','outward'].includes(direction)||!['start','center','end'].includes(align)||!Number.isFinite(offset)||!Number.isFinite(depth)||depth<=0)throw new TypeError('Invalid flyout dimensions or direction');
 let checkedSpan='full';
 if(span!=='full'){
  plain(span,['unit','value']);
  if(!['px','ratio'].includes(span.unit)||!Number.isFinite(span.value)||span.value<=0||span.unit==='ratio'&&span.value>1)throw new TypeError('Invalid flyout span');
  checkedSpan=Object.freeze({unit:span.unit,value:span.value});
 }
 return Object.freeze({edge,direction,span:checkedSpan,align,offset,depth});
}

/** Pure visible geometry in workspace CSS pixels; never flips an explicit edge/direction. */
export function ownedFlyoutRect(owner,bounds,placement,tab={width:28,height:80}){
 const config=flyoutPlacement(placement);
 if(![owner.x,owner.y,owner.width,owner.height,bounds.left,bounds.top,bounds.right,bounds.bottom,tab.width,tab.height,tab.offset??0].every(Number.isFinite)||owner.width<0||owner.height<0||bounds.right<bounds.left||bounds.bottom<bounds.top||tab.width<0||tab.height<0)throw new TypeError('Invalid owner/workspace rectangle');
 const side=['left','right'].includes(config.edge),near=['left','top'].includes(config.edge),sign=near?-1:1;
 const edge=side?owner.x+(near?0:owner.width):owner.y+(near?0:owner.height);
 const low=side?bounds.left:bounds.top,high=side?bounds.right:bounds.bottom;
 const anchor=Math.max(low,Math.min(high,edge)),travel=sign*(config.direction==='outward'?1:-1);
 const available=travel>0?high-anchor:anchor-low,depth=Math.min(config.depth,Math.max(0,available));
 const alongStart=side?owner.y:owner.x,alongSize=side?owner.height:owner.width;
 const alongLow=side?bounds.top:bounds.left,alongHigh=side?bounds.bottom:bounds.right;
 const requestedSpan=config.span==='full'?alongSize:config.span.unit==='ratio'?alongSize*config.span.value:config.span.value;
 const span=Math.min(requestedSpan,alongHigh-alongLow),alignment={start:0,center:.5,end:1}[config.align];
 const along=Math.max(alongLow,Math.min(alongHigh-span,alongStart+(alongSize-requestedSpan)*alignment+config.offset));
 const normal=travel>0?anchor:anchor-depth;
 const rect={x:side?normal:along,y:side?along:normal,width:side?depth:span,height:side?span:depth};
 const close={x:side?-travel*depth:0,y:side?0:-travel*depth};
 const clamp=(v,min,max)=>Math.max(min,Math.min(Math.max(min,max),v));
 // Tabs sit on the traveling edge, clamped independently in both logical states.
 const tabAt=position=>({x:clamp(side?(travel>0?position:position-tab.width):along+(tab.offset??0),bounds.left,bounds.right-tab.width),y:clamp(side?along+(tab.offset??0):(travel>0?position:position-tab.height),bounds.top,bounds.bottom-tab.height)});
 const openTab=tabAt(anchor+travel*depth),closedTab=tabAt(anchor);
 return Object.freeze({rect:Object.freeze(rect),close:Object.freeze(close),openTab:Object.freeze(openTab),closedTab:Object.freeze(closedTab),usable:depth>=1&&span>=1});
}
/** Resize a rectangle, preserving the opposite edge and respecting owner bounds. */
export function resizePanelRect(rect,edge,dx,dy,bounds,{minWidth=160,minHeight=80}={}){
 if(!RESIZE_EDGES.includes(edge)||![rect.x,rect.y,rect.width,rect.height,dx,dy,bounds.left,bounds.top,bounds.right,bounds.bottom,minWidth,minHeight].every(Number.isFinite))throw new TypeError('Finite panel geometry and a valid resize edge required');
 if(rect.width<0||rect.height<0||bounds.right<bounds.left||bounds.bottom<bounds.top||minWidth<0||minHeight<0)throw new TypeError('Nonnegative dimensions and ordered bounds required');
 let left=rect.x,top=rect.y,right=left+rect.width,bottom=top+rect.height;
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,Math.max(lo,hi)));
 if(edge.includes('w'))left=clamp(left+dx,bounds.left,right-Math.min(minWidth,right-bounds.left));
 if(edge.includes('e'))right=clamp(right+dx,left+Math.min(minWidth,bounds.right-left),bounds.right);
 if(edge.includes('n'))top=clamp(top+dy,bounds.top,bottom-Math.min(minHeight,bottom-bounds.top));
 if(edge.includes('s'))bottom=clamp(bottom+dy,top+Math.min(minHeight,bounds.bottom-top),bounds.bottom);
 return {x:left,y:top,width:right-left,height:bottom-top};
}

/**
 * Place a window inside a region without covering `occupied` windows: full size first, then smaller
 * (keeping `width`:`height` body proportions, `chrome` excluded). When nothing fits, cascade inside the region.
 */
export function placeInRegion(region,{width,height,chrome=0},occupied=[],{gap=24,minScale=.5,cascade=32}={}){
 const right=region.x+region.width,bottom=region.y+region.height;
 const fit=Math.min(1,region.width/width,Math.max(1,region.height-chrome)/height);
 const sized=scale=>({width:Math.floor(width*scale),height:Math.floor(height*scale)+chrome});
 const xs=[region.x,...occupied.map(r=>r.x+r.width+gap)],ys=[region.y,...occupied.map(r=>r.y+r.height+gap)];
 for(let scale=fit;scale>=minScale;scale-=.02){
  const size=sized(scale);
  for(const y of [...ys].sort((a,b)=>a-b))for(const x of [...xs].sort((a,b)=>a-b)){
   if(x<region.x||y<region.y||x+size.width>right||y+size.height>bottom)continue;
   if(occupied.every(r=>x>=r.x+r.width||x+size.width<=r.x||y>=r.y+r.height||y+size.height<=r.y))return {x,y,...size};
  }
 }
 const size=sized(fit),step=occupied.length*cascade;
 return {x:region.x+Math.min(step,Math.max(0,right-region.x-size.width)),y:region.y+Math.min(step,Math.max(0,bottom-region.y-size.height)),...size};
}
