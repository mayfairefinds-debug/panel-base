import {normalizePanel} from './layout.js';
import {panelGroups} from './panel-groups.js';
export const MINIMIZE_TARGETS=Object.freeze(['icons-bottom','icons-center','flyout-left','flyout-right','flyout-top','flyout-bottom','tile']);
export function workspacePreferences(value={}){
 return {minimizeTo:MINIMIZE_TARGETS.includes(value?.minimizeTo)?value.minimizeTo:'icons-bottom'};
}
/** Geometry only. No titles, content, credentials or application data. */
export function panelLayout(value){
 if(value?.version!==1||!Array.isArray(value.panels)||value.panels.length>100)throw new TypeError('Invalid panel settings');
 const seen=new Set();const panels=value.panels.map(raw=>{
  const checked=normalizePanel(raw);if(!checked||seen.has(checked.id))throw new TypeError('Unique panel IDs required');seen.add(checked.id);
  const {id,edge,placement,barAlign,barOrder,open,hidden,minimized,x,y,w,h,flyoutWidth,flyoutHeight,freeLayout}=checked;
  return {id,edge,placement,barAlign,barOrder,open,hidden,minimized,x,y,w,h,flyoutWidth,flyoutHeight,freeLayout};
 });return {version:1,workspace:workspacePreferences(value.workspace),groups:panelGroups(value.groups),panels};
}
