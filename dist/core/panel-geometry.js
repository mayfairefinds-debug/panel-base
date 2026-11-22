export const RESIZE_EDGES=Object.freeze(['n','ne','e','se','s','sw','w','nw']);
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
