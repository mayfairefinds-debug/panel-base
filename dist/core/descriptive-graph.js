// Descriptive content only. No execution, storage or workspace geometry.
export function validateGraph(graph){
 if(!graph||typeof graph.id!=='string'||!graph.id||!Array.isArray(graph.nodes)||!Array.isArray(graph.edges)||graph.id.length>200||graph.nodes.length>1000||graph.edges.length>4000)throw TypeError('Invalid graph');
 const ids=new Set(),edgeIds=new Set();
 for(const n of graph.nodes){
  if(!n||typeof n.id!=='string'||!n.id||n.id.length>200||ids.has(n.id)||typeof n.label!=='string'||n.label.length>200||!Number.isFinite(n.x)||!Number.isFinite(n.y)||n.x<0||n.y<0||n.x>100000||n.y>100000)throw TypeError('Invalid or duplicate node');
  ids.add(n.id);
  if(n.reference!=null&&(!['sourceId','scopeId','recordId'].every(k=>typeof n.reference[k]==='string'&&n.reference[k]&&n.reference[k].length<=200)))throw TypeError('Invalid source reference');
 }
 for(const e of graph.edges){
  if(!e||typeof e.id!=='string'||!e.id||e.id.length>200||edgeIds.has(e.id)||!ids.has(e.from)||!ids.has(e.to)||typeof e.label!=='string'||e.label.length>200)throw TypeError('Invalid or dangling edge');
  edgeIds.add(e.id);
 }
 return structuredClone(graph);
}
export function editGraph(graph,operation){
 const next=validateGraph(graph),{type,id}=operation;
 const node=()=>{const n=next.nodes.find(n=>n.id===id);if(!n)throw Error('Unknown node');return n;};
 switch(type){
 case 'add':next.nodes.push(structuredClone(operation.node));break;
 case 'rename':node().label=operation.label;break;
 case 'move':Object.assign(node(),{x:operation.x,y:operation.y});break;
 case 'reference':node().reference=structuredClone(operation.reference);break;
 case 'remove':node();next.nodes=next.nodes.filter(n=>n.id!==id);next.edges=next.edges.filter(e=>e.from!==id&&e.to!==id);break;
 case 'connect':next.edges.push(structuredClone(operation.edge));break;
 case 'disconnect':if(!next.edges.some(e=>e.id===id))throw Error('Unknown edge');next.edges=next.edges.filter(e=>e.id!==id);break;
 default:throw Error('Unknown graph operation');
 }
 return validateGraph(next);
}
