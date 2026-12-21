import { DOCK_EDGES } from '../core/docking.js';
import { atomStyleURL } from '../atoms/styles.js';

// Directional geometry comes from one table; sizes and spacing are public tokens.
const edgeRules = Object.entries(DOCK_EDGES).map(([name, edge]) => {
  const side = edge.axis === 'x';
  const size = side
    ? 'width:var(--flyout-width,var(--flyout-size,320px));height:var(--flyout-height,var(--flyout-span,calc(100% - var(--panel-bar-height,0px) - 2 * var(--dock-inset,28px))))'
    : 'width:var(--flyout-width,var(--flyout-span,550px));height:var(--flyout-height,var(--flyout-size,220px))';
  const anchor = side
    ? `${edge.anchor}:0;${edge.opposite}:auto;top:calc(var(--panel-bar-height,0px) + var(--dock-inset,28px));bottom:auto`
    : `${edge.anchor}:${name === 'top' ? 'var(--panel-bar-height,0px)' : '0'};${edge.opposite}:auto;left:var(--dock-gutter,36px);right:auto`;
  const tab = side
    ? `${edge.anchor}:calc(100% + var(--tab-lane-offset,0px));${edge.opposite}:auto;top:var(--tab-offset,20px);bottom:auto`
    : `${edge.anchor}:calc(100% + var(--tab-lane-offset,0px));${edge.opposite}:auto;left:var(--tab-offset,20px);right:auto`;
  const stacked = side
    ? 'top:calc(var(--workspace-top,0px) + var(--dock-inset,28px));height:var(--flyout-height,var(--flyout-span,calc(100dvh - var(--workspace-top,0px) - 2 * var(--dock-inset,28px))))'
    : `${edge.anchor}:${name === 'top' ? 'var(--workspace-top,0px)' : '0'}`;
  return `
    :host([edge=${name}]){${anchor};${size};transform:translate${edge.axis.toUpperCase()}(${edge.sign * 100}%)}
    :host([edge=${name}][open]){transform:translate${edge.axis.toUpperCase()}(0)}
    :host([edge=${name}]) .tab{${tab}}
    :host([layout=stack][edge=${name}]){${stacked}}
  `;
}).join('');

export const panelStyles = `
@import url("${atomStyleURL}");
:host{position:absolute;left:var(--x,40px);top:var(--y,30px);width:var(--w,360px);height:var(--h,300px);max-width:calc(100% - 2 * var(--dock-gutter,36px));max-height:calc(100% - var(--dock-clearance,40px));display:block;z-index:10;font:12px system-ui,sans-serif;color:var(--text,#25312c)}
*{box-sizing:border-box}:host([hidden]),:host([data-panel-tab-inactive]){display:none!important}
.shell{height:100%;display:flex;flex-direction:column;--atom-cut:var(--panel-cut,12px);filter:drop-shadow(0 5px 10px #0000000c)}
header{position:relative;z-index:2;height:var(--panel-bar,26px);flex-shrink:0;display:flex;align-items:center;gap:8px;padding:2px 4px 0 10px}
.handle{flex:1;min-width:0;align-self:stretch;cursor:grab;touch-action:none;display:flex;align-items:center;gap:6px;font:500 10px/1 system-ui,sans-serif;letter-spacing:.15px;white-space:nowrap}.title{overflow:hidden;text-overflow:ellipsis}.grip{width:3px;height:8px;background:var(--accent,#4b8062);opacity:.7;flex-shrink:0}
.group-tab-slot,.header-tab-slot{display:none;min-width:0}
:host([data-panel-group-tabs]) .group-tab-slot,:host([data-panel-header-tabs]) .header-tab-slot{display:block;flex:1 1 120px;overflow:visible}
:host([data-panel-group-tabs]) header,:host([data-panel-header-tabs]) header{height:auto;min-height:var(--panel-bar,26px);padding-top:2px;padding-bottom:2px;gap:4px;flex-wrap:wrap}
:host([data-panel-group-tabs]) .handle,:host([data-panel-header-tabs]) .handle{flex:0 0 10px}
:host([data-panel-group-tabs]) .title,:host([data-panel-header-tabs]) .title{display:none}
:host([data-panel-group-tabs][data-panel-header-tabs]) header{flex-wrap:wrap}
:host([data-panel-group-tabs][data-panel-header-tabs]) .header-tab-slot{order:4;flex-basis:100%}
slot[name]::slotted(*){min-width:0;max-width:100%;margin:0}
.actions{display:flex;align-items:center;gap:5px;flex-shrink:0;margin-left:auto}.location{width:58px;min-height:22px;padding:0;border:0;background:var(--surface,#fff);color:var(--muted,#748078);font-size:9px}.close,.minimize{--control-height:22px;--icon-size:12px}
.handle:focus-visible,.body:focus-visible{outline:2px solid var(--accent,#4b8062);outline-offset:-1px}
.body{position:relative;flex:1;min-width:0;min-height:0;container:panel / inline-size;overflow-wrap:anywhere;padding:0 1px 5px;clip-path:polygon(0 0,100% 0,100% calc(100% - var(--panel-cut,12px)),calc(100% - var(--panel-cut,12px)) 100%,0 100%)}
::slotted(*){min-width:0;max-width:100%}::slotted(img),::slotted(svg),::slotted(canvas),::slotted(video){object-fit:contain}
.tab{display:none;position:absolute;pointer-events:auto}
.resize-handle{display:none;position:absolute;z-index:4;border:0;padding:0;border-radius:0;background:transparent;color:var(--muted);min-width:0;min-height:0;touch-action:none;opacity:0}
:host(:not([resizable=false]):not([minimized]):not([pinned]):not([data-panel-group-pinned])) .resize-handle{display:block}
.resize-handle:hover,.resize-handle:focus-visible{opacity:1;background:color-mix(in srgb,var(--accent) 15%,transparent)}
.resize-handle[data-edge=n],.resize-handle[data-edge=s]{left:12px;right:12px;height:6px;cursor:ns-resize}
.resize-handle[data-edge=n]{top:0}.resize-handle[data-edge=s]{bottom:0}
.resize-handle[data-edge=e],.resize-handle[data-edge=w]{top:12px;bottom:12px;width:6px;cursor:ew-resize}
.resize-handle[data-edge=e]{right:0}.resize-handle[data-edge=w]{left:0}
.resize-handle[data-edge=ne],.resize-handle[data-edge=se],.resize-handle[data-edge=sw],.resize-handle[data-edge=nw]{width:12px;height:12px}
.resize-handle[data-edge=ne]{right:0;top:0;cursor:nesw-resize}.resize-handle[data-edge=se]{right:0;bottom:0;cursor:nwse-resize;opacity:.65}
.resize-handle[data-edge=sw]{left:0;bottom:0;cursor:nesw-resize}.resize-handle[data-edge=nw]{left:0;top:0;cursor:nwse-resize}
:host([selected]) .shell,:host([selected]) .mini{outline:1px solid var(--accent);outline-offset:3px}:host([data-panel-group-pinned]) .handle,:host([data-panel-group-pinned]) .mini-handle,:host([pinned]) .handle,:host([pinned]) .mini-handle{cursor:default}:host([favorite]) .grip{background:var(--warning,#e5be75)}
.mini{height:100%;display:flex;flex-direction:column;--atom-cut:var(--panel-cut,12px)}.mini[hidden]{display:none!important}.mini-head{display:flex;align-items:center;min-height:18px;padding:2px 3px 0 7px;gap:3px}.mini-handle{display:flex;align-items:center;gap:5px;flex:1;min-width:0;align-self:stretch;cursor:grab;touch-action:none}.mini-label{font:8px system-ui,sans-serif;color:var(--muted,#748078);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mini-close{--control-height:16px;--icon-size:9px}.mini-open{display:block;flex:1;min-height:0;width:100%;padding:2px 8px 8px;text-align:left;background:transparent;border:0;color:inherit;cursor:pointer}.mini-open:focus-visible,.mini-handle:focus-visible{outline:2px solid var(--accent,#4b8062);outline-offset:-2px}.mini-open:hover{background:color-mix(in srgb,var(--accent,#4b8062) 4%,transparent)}
.mini-icon{display:none}
:host([minimized]:not([edge])){width:var(--minimized-width,192px);height:var(--minimized-height,112px);container-type:inline-size}:host([minimized]:not([edge])) .shell{display:none}
:host([edge]){pointer-events:none;max-height:calc(100% - var(--dock-clearance,40px));transition:transform var(--flyout-duration,280ms) var(--flyout-easing,cubic-bezier(.22,.8,.25,1))}
:host([edge]) .shell{visibility:hidden;pointer-events:none;transition:visibility 0s var(--flyout-duration,280ms)}:host([edge][open]) .shell{visibility:visible;pointer-events:auto;transition-delay:0s}:host([edge]) .tab{display:block}
${edgeRules}
/* Logical panel ownership keeps the same shell/slot in workspace coordinates. */
:host([data-panel-owned][edge]){pointer-events:none!important;position:absolute;left:var(--owned-x,0px);top:var(--owned-y,0px);right:auto;bottom:auto;width:var(--owned-width,0px);height:var(--owned-height,0px);max-width:none;max-height:none;margin:0;transform:translate(var(--owned-close-x,0px),var(--owned-close-y,0px))}
:host([data-panel-owned][edge][open]){transform:translate(0,0)}
:host([data-panel-owned][edge]) .tab{left:var(--owned-closed-tab-x,0px);top:var(--owned-closed-tab-y,0px);right:auto;bottom:auto}
:host([data-panel-owned][edge][open]) .tab{left:var(--owned-tab-x,0px);top:var(--owned-tab-y,0px)}
:host([data-panel-owner-no-space]) .shell{visibility:hidden!important;pointer-events:none!important}
:host([data-panel-owner-suspended]){display:none!important}
:host([layout=stack]:not([edge])){position:relative;left:auto!important;top:auto!important;width:calc(100% - var(--stack-left-gutter,var(--dock-gutter,36px)) - var(--stack-right-gutter,var(--dock-gutter,36px)))!important;max-height:none;margin:16px var(--stack-right-gutter,var(--dock-gutter,36px)) 14px var(--stack-left-gutter,var(--dock-gutter,36px))}
:host([layout=stack][minimized]:not([edge])){width:var(--minimized-width,192px)!important}
/* Closed mobile content is inert; its attached navigation tabs remain above scrolling panels. */
:host([layout=stack][edge]:not([open]):not([data-panel-owned])){z-index:2147482000!important}
:host([layout=stack][edge]){position:fixed;max-height:calc(100dvh - var(--workspace-top,0px) - var(--dock-clearance,40px))}
:host([data-panel-fit]:not([edge]):not([placement=bar]):not([layout=stack])){left:clamp(0px,var(--x,40px),var(--fit-max-x));top:clamp(var(--fit-min-y),var(--y,30px),var(--fit-max-y))}
 /* Bar placement uses the same shell and slot, with compact chrome. */
:host([placement=bar]){position:absolute;left:var(--bar-x,8px)!important;top:var(--bar-y,0px)!important;width:var(--bar-width,200px)!important;height:40px!important;max-width:none;max-height:none;margin:0;transform:none}
:host([placement=bar]) .shell{flex-direction:row;align-items:center;--atom-cut:0;filter:none}
:host([placement=bar]) header{width:16px;height:100%;padding:0 3px;flex:none;gap:0}
:host([placement=bar][data-panel-group-tabs]) header,:host([placement=bar][data-panel-header-tabs]) header{width:auto;max-width:60%;min-width:0;flex:1}
:host([placement=bar]) .handle{width:10px;flex:none}
:host([placement=bar]) .title{display:none}
:host([placement=bar]) .actions{display:none;position:absolute;left:0;top:100%;padding:4px;background:var(--surface);border:1px solid var(--line);z-index:5}
:host([placement=bar]) header:hover .actions,:host([placement=bar]) header:focus-within .actions{display:flex}
:host([placement=bar]) .body{flex:1;padding:0 5px;clip-path:none;overflow:auto}
/* Workspace-owned icon positions never overwrite the full panel geometry. */
:host([minimized][minimize-presentation=icon]){position:absolute!important;left:var(--mini-x,8px)!important;top:var(--mini-y,8px)!important;width:44px!important;height:44px!important;max-width:none;max-height:none;margin:0;transform:none;transition:none;pointer-events:auto;z-index:2147483000!important}
:host([minimized][minimize-presentation=icon]) .shell,:host([minimized][minimize-presentation=icon]) .tab,:host([minimized][minimize-presentation=icon]) .mini-head,:host([minimized][minimize-presentation=icon]) .mini-summary{display:none}
:host([minimized][minimize-presentation=icon]) .mini-open{padding:10px;text-align:center}
:host([minimized][minimize-presentation=icon]) .mini-icon{display:inline-block;--icon-size:24px}

@media(hover:none){.resize-handle[data-edge=n],.resize-handle[data-edge=s]{height:10px}.resize-handle[data-edge=e],.resize-handle[data-edge=w]{width:10px}header{min-height:30px}.close,.minimize{--control-height:28px}.location{min-height:26px}}
@container(width < 96px){.mini-label{display:none}.mini-open{padding:2px 5px 5px}}
@media(prefers-reduced-motion:reduce){:host([edge]){transition:none}:host([edge]) .shell{transition:none}}
`;
