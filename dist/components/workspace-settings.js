import {element} from '../atoms/ui.js';
import {field,select} from '../atoms/inputs.js';
import {panelGroupControls} from './panel-groups.js';

/** Native settings controls; the host owns persistence and controller lifetime. */
export function workspaceSettings(workspace,root){
  const targets=[['icons-bottom','Icons at bottom center'],['icons-center','Icons at screen center'],['flyout-right','Right flyout'],['flyout-left','Left flyout'],['flyout-bottom','Bottom flyout'],['flyout-top','Top flyout'],['tile','Summary at panel position']];
  const control=select(targets.map(([value,label])=>({value,label})),{label:'Minimize panels to',value:workspace.options.minimizeTo,onChange:()=>workspace.configure({minimizeTo:control.value})});
  const groups=panelGroupControls(workspace,root);
  const node=element('div',{'data-workspace-settings':''},[field('Minimize panels to',control),element('details',{},[element('summary',{},'Panel groups'),groups])]);
  const abort=new AbortController();root.addEventListener('workspace-settings-change',()=>{control.value=workspace.options.minimizeTo;},{signal:abort.signal});
  node.dispose=()=>{abort.abort();groups.dispose();};return node;
}
