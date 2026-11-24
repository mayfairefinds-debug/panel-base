import { AtomCapabilityRegistry } from '../core/atom-capabilities.js';
import { registerNativeField, registerPanelInstance } from '../platform/atom-capability-adapters.js';
import { button } from '../atoms/inputs.js';
import { element, icon } from '../atoms/ui.js';
import { tooltip } from '../atoms/overlays.js';

// Local diagnostic face only. Its principal is established by the in-page
// authenticated workspace owner; nothing is served as a network/MCP endpoint.
export function createAtomBridgeLab({ formHost, viewerPanel, inventorySource, isActive }) {
  let registered=[], tooltips=[], registry;
  const feedback=element('output',{className:'merchant-capability-result',role:'status','aria-live':'polite'});
  const controls=element('div',{className:'merchant-capability-list'});
  const root=element('section',{'aria-label':'Atom capability lab',className:'merchant-capability-lab'});
  const description=element('p',{className:'merchant-muted'},'Inspect live controls. Only Item Viewer open/close actions can make changes; inventory and price remain read-only. Hover or focus an action for details.');
  root.append(description,controls,feedback);
  const principal='local-merchant-workspace';
  function reset(){
    for(const dispose of tooltips)dispose();
    tooltips=[];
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
  function control(label,iconName,details,instanceId,operation,input){
    const actionButton=button('',{
      'aria-label':label,
      onClick:()=>action(instanceId,operation,input)
    });
    actionButton.append(icon(iconName),element('span',{},label));
    tooltips.push(tooltip(actionButton,details));
    return actionButton;
  }
  function group(label,kind,actions){
    const heading=element('div',{className:'merchant-capability-heading'},[
      element('strong',{},label),
      element('small',{},kind)
    ]);
    const row=element('div',{className:'merchant-capability-actions'},actions);
    controls.append(element('section',{className:'merchant-capability-group'},[heading,row]));
  }
  function showDiscovery(available){
    feedback.textContent=available.map(item=>item.id+' · '+item.operations.map(op=>op.id).join(', ')).join('\\n');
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
    const discover=button('',{'aria-label':'Discover available atom operations',
      onClick:async()=>{
        if(!isActive()){reset();feedback.textContent='Choose a signed-in workspace first.';return;}
        try{showDiscovery(await registry.list(principal));}
        catch{feedback.textContent='Capability discovery failed';}
      }});
    discover.append(icon('search'),element('span',{},'Discover'));
    tooltips.push(tooltip(discover,'List only the currently registered actions your local workspace allows. Does not change any data.'));
    group('Capability inspector','Discovery',[discover]);
    if(cost)group('Paid each ($)','Native field',[
      control('Read value','info','Read the current purchase-price input without changing the draft or publishing.', 'workspace/paid_each','read_state')
    ]);
    group('Inventory','Read-only source',[
      control('Read count','info','Show the number of loaded inventory records and the current load phase; no item details or writes.', 'workspace/inventory_count','read_state')
    ]);
    group('Item Viewer','Panel and flyout',[
      control('Inspect','info','Read the actual panel state, visibility and docking edge.', 'workspace/item_viewer','read_state'),
      control('Open','plus','Restore and show the real Item Viewer panel. No inventory edits.', 'workspace/item_viewer','open'),
      control('Close','close','Close the actual Item Viewer panel. Does not erase the selected item or change inventory.', 'workspace/item_viewer','close')
    ]);
    feedback.textContent='Found '+available.length+' authorized atom instances. Choose an action to inspect live state.';

  }
  return {node:root,refresh,dispose:reset};
}
