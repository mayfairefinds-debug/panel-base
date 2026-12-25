import {validateGraph,editGraph} from '../core/descriptive-graph.js';
import {element} from '../atoms/ui.js';
import {button,input,select,field} from '../atoms/inputs.js';
import {svg,svgElement} from '../atoms/svg.js';

// Graph is a host-owned document; edits are local until explicit Save.
export function createFlowchart(initial,{save,revision=null,makeId=()=>crypto.randomUUID(),readOnly=false}={}){
 let graph=validateGraph(initial),selected='',dirty=false,disposed=false,saving=false;
 const lifetime=new AbortController();
 const root=element('section',{'aria-label':'Flowchart'}),notice=element('p',{role:'status'});
 const canvas=element('div',{style:{position:'relative',overflow:'auto',maxHeight:'420px',border:'1px solid var(--line)'}});
 const controls=element('div'),label=input({'aria-label':'Node label'}),x=input({type:'number',min:0,'aria-label':'Node X'}),y=input({type:'number',min:0,'aria-label':'Node Y'});
 const picker=element('select',{'aria-label':'Selected node'}),target=element('select',{'aria-label':'Connect to node'}),edgePicker=element('select',{'aria-label':'Connection'});
 const edgeLabel=input({'aria-label':'Connection label'});
 const saveButton=button('Save graph',{onClick:async()=>{
  if(!save||disposed||saving||!dirty)return;
  const captured=structuredClone(graph);saving=true;saveButton.disabled=true;
  try{
   const receipt=await save(captured,{expectedRevision:revision,signal:lifetime.signal});
   if(disposed)return;
   if(!receipt||receipt.graphId!==captured.id||!['string','number'].includes(typeof receipt.revision)||typeof receipt.revision==='number'&&!Number.isFinite(receipt.revision))throw Error('Host did not acknowledge this graph save');
   revision=receipt.revision;if(JSON.stringify(graph)===JSON.stringify(captured))dirty=false;
   notice.textContent=dirty?'Newer edits remain unsaved':'Saved';
  }catch(e){if(!disposed)notice.textContent='Not saved: '+e.message;}
  finally{saving=false;if(!disposed)saveButton.disabled=!dirty;}
 }});
 function apply(operation){if(disposed)return;try{graph=editGraph(graph,operation);dirty=true;notice.textContent='Unsaved changes';render();}catch(e){notice.textContent=e.message;}}
 function choose(id){selected=id;render();}
 function options(control,items,value){control.replaceChildren(element('option',{value:''},'Select'),...items.map(([id,name])=>element('option',{value:id},name)));control.value=value;}
 function render(){
  const current=graph.nodes.find(n=>n.id===selected);if(!current)selected='';
  options(picker,graph.nodes.map(n=>[n.id,n.label]),selected);
  const previousTarget=target.value,previousEdge=edgePicker.value;
  options(target,graph.nodes.map(n=>[n.id,n.label]),previousTarget);
  options(edgePicker,graph.edges.map(e=>[e.id,graph.nodes.find(n=>n.id===e.from).label+' → '+graph.nodes.find(n=>n.id===e.to).label+(e.label?' ('+e.label+')':'')]),previousEdge);
  label.value=current?.label??'';x.value=current?.x??0;y.value=current?.y??0;
  saveButton.disabled=!save||!dirty||saving;
  const width=Math.max(320,...graph.nodes.map(n=>n.x+160)),height=Math.max(240,...graph.nodes.map(n=>n.y+70));
  const surface=element('div',{style:{position:'relative',width:width+'px',height:height+'px'}});
  const nodes=new Map(graph.nodes.map(n=>[n.id,n]));
  const lines=svg(graph.edges.flatMap(e=>{const a=nodes.get(e.from),b=nodes.get(e.to);return [svgElement('line',{x1:a.x+65,y1:a.y+18,x2:b.x+65,y2:b.y+18,stroke:'currentColor','stroke-width':2}),svgElement('text',{x:(a.x+b.x)/2+65,y:(a.y+b.y)/2+12,fill:'currentColor','font-size':11},e.label)];}),{width,height,label:'Descriptive connections',style:'position:absolute;inset:0;pointer-events:none'});
  surface.append(lines);
  for(const n of graph.nodes){
   const node=button(n.label||'Unnamed node',{'aria-pressed':String(selected===n.id),style:{position:'absolute',left:n.x+'px',top:n.y+'px',width:'130px',minHeight:'36px',touchAction:'none'},onClick:()=>choose(n.id)});
   let start=null;
   if(!readOnly){node.addEventListener('pointerdown',e=>{if(e.button!==0)return;start={x:e.clientX,y:e.clientY};node.setPointerCapture(e.pointerId);});
   node.addEventListener('pointercancel',()=>{start=null;});
   node.addEventListener('pointerup',e=>{if(!start)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;if(Math.abs(dx)+Math.abs(dy)>4){selected=n.id;apply({type:'move',id:n.id,x:Math.max(0,n.x+dx),y:Math.max(0,n.y+dy)});};});}
   surface.append(node);
  }
  canvas.replaceChildren(surface);
 }
 picker.addEventListener('change',()=>choose(picker.value));
 controls.append(button('Add node',{onClick:()=>{selected=makeId();apply({type:'add',node:{id:selected,label:'New node',x:20+(graph.nodes.length%3)*150,y:20+Math.floor(graph.nodes.length/3)*75}});}}),
 picker,field('Label',label),button('Rename',{onClick:()=>apply({type:'rename',id:selected,label:label.value})}),
 field('X',x),field('Y',y),button('Move node',{onClick:()=>apply({type:'move',id:selected,x:x.valueAsNumber,y:y.valueAsNumber})}),
 button('Remove node',{onClick:()=>apply({type:'remove',id:selected})}),
 target,edgeLabel,button('Connect',{onClick:()=>apply({type:'connect',edge:{id:makeId(),from:selected,to:target.value,label:edgeLabel.value}})}),
 edgePicker,button('Disconnect',{onClick:()=>apply({type:'disconnect',id:edgePicker.value})}),saveButton);
 if(readOnly){root.append(canvas,notice);}else{root.append(canvas,controls,notice);}render();
 root.snapshot=()=>structuredClone(graph);root.isDirty=()=>dirty;
 root.dispose=()=>{if(disposed)return;disposed=true;lifetime.abort();root.remove();};
 return root;
}
