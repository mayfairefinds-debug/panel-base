import { AtomCapabilityRegistry } from '../core/atom-capabilities.js';
import { registerNativeField, registerPanelInstance } from '../platform/atom-capability-adapters.js';
import { button } from '../atoms/inputs.js';
import { element } from '../atoms/ui.js';

// Local diagnostic face only. Its principal is established by the in-page
// authenticated workspace owner; nothing is served as a network/MCP endpoint.
export function createAtomBridgeLab({ formHost, viewerPanel, inventorySource, isActive }) {
  let registered=[], registry;
  const feedback=element('pre',{style:{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:'260px',overflowY:'auto'},role:'status'});
  const controls=element('div',{style:{display:'flex',gap:'8px',flexWrap:'wrap'}});
  const root=element('section',{'aria-label':'Atom capability lab'});
  const description=element('p',{},'Local capability inspection. Inventory and Paid each are read-only here. Item viewer actions use the actual panel API. No inventory item is saved or published.');
  root.append(description,controls,feedback);
  const principal='local-merchant-workspace';
  function reset(){
    for(const dispose of registered)dispose();
    registered=[];registry=null;
    controls.replaceChildren();
    feedback.textContent='';
  }
  async function action(instanceId,operation,input={}){
    if(!isActive()) {reset();feedback.textContent='Choose a signed-in workspace first.';return;}
    try {
      const result=await registry.invoke({instanceId,operation,input},principal);
      feedback.textContent=JSON.stringify({instanceId,operation,result},null,2);
    }catch(error){
      feedback.textContent=error.code?error.code+': '+error.message:'Operation failed';
    }
  }
  function control(label,instanceId,operation,input){
    controls.append(button(label,{onClick:()=>action(instanceId,operation,input)}));
  }
  async function refresh(){
    reset();
    if(!isActive()){feedback.textContent='Choose a signed-in workspace first.';return;}
    registry=new AtomCapabilityRegistry({
      allowWrites:true,
      authorize:({principal:actor,instanceId,operation,effect})=>
        actor===principal&&isActive()&&
        (effect==='read'||(instanceId==='workspace/item_viewer'&&['open','close'].includes(operation)))
    });
    // Bind a known, named native input inside the application's existing
    // input form. No general DOM scan or private/password field discovery.
    const cost=formHost.querySelector('input[aria-label="Paid each ($)"]');
    if(cost)registered.push(registerNativeField(registry,{id:'workspace/paid_each',control:cost}));
    registered.push(registerPanelInstance(registry,{id:'workspace/item_viewer',panel:viewerPanel}));
    const unregInventory=registry.register({
      id:'workspace/inventory_count',kind:'inventory_summary',
      operations:[{id:'read_state',title:'Read inventory count',description:'Read only the current loaded item count',
        effect:'read',inputSchema:{type:'object',properties:{},additionalProperties:false},
        outputSchema:{type:'object',properties:{loaded:{type:'integer',minimum:0},phase:{type:'string'}},required:['loaded','phase'],additionalProperties:false}}],
      handlers:{read_state:{
        validateInput:input=>Object.keys(input).length===0,
        execute:()=>({loaded:inventorySource.state.items.length,phase:inventorySource.state.phase}),
        validateOutput:out=>Number.isInteger(out.loaded)&&out.loaded>=0&&typeof out.phase==='string'
      }}
    });
    registered.push(unregInventory);
    const available=await registry.list(principal);
    controls.append(button('Discover capabilities',{onClick:async()=>{
      if(!isActive()){reset();feedback.textContent='Choose a signed-in workspace first.';return;}
      try{const all=await registry.list(principal);
        feedback.textContent=JSON.stringify({discovered:all.map(item=>({id:item.id,kind:item.kind,operations:item.operations.map(op=>op.id)}))},null,2);
      }catch{feedback.textContent='Capability discovery failed';}
    }}));
    if(cost)control('Read Paid each','workspace/paid_each','read_state');
    control('Read inventory count','workspace/inventory_count','read_state');
    control('Read Item Viewer','workspace/item_viewer','read_state');
    control('Open Item Viewer','workspace/item_viewer','open');
    control('Close Item Viewer','workspace/item_viewer','close');
    feedback.textContent=JSON.stringify({discovered:available.map(item=>({id:item.id,kind:item.kind,operations:item.operations.map(op=>op.id)}))},null,2);
  }
  return {node:root,refresh,dispose:reset};
}
