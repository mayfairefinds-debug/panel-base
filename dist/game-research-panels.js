import {DataChannel} from './core/data.js';
import {createDatasetExplorer} from './components/dataset-explorer.js';
import {createFlowchart} from './components/flowchart.js';
import {validateGraph} from './core/descriptive-graph.js';
import {element} from './atoms/ui.js';
import {button} from './atoms/inputs.js';

// Domain projection: no copied project persistence or new context owner.
export function gameDatasets(snapshot){
 const p=snapshot.project;
 if(!p)return [];
 return [
 {id:'tiles',title:'Tile definitions',rows:p.tiles},
 {id:'scenes',title:'Scenes',rows:p.scenes.map(({id,name,width,height,parentId})=>({id,name,width,height,parentId:parentId??null}))},
 {id:'definitions',title:'Game definitions',rows:(p.records??[]).map(({id,name,kind,description,references,properties})=>({id,name,kind,description,references:references.join(', '),properties:JSON.stringify(properties)}))}
 ];
}
export function projectRelationshipGraph(p){
 return validateGraph({id:'relationships-'+p.id,nodes:(p.records??[]).map((r,i)=>({id:r.id,label:r.name,x:20+(i%4)*160,y:20+Math.floor(i/4)*80,reference:{sourceId:'game-project',scopeId:p.id,recordId:r.id}})),edges:(p.records??[]).flatMap(r=>r.references.map((to,i)=>({id:r.id+':'+i,from:r.id,to,label:'references'})))});
}
// Graph drafts are separate from authoritative game definitions. Host-owned
// storage uses a dedicated document key and compares the captured raw revision.
export function graphRepository(getStorage=()=>window.localStorage){
 const key=id=>'base-descriptive-graph-v1:'+encodeURIComponent(id);
 return {
  read(initial){const raw=getStorage().getItem(key(initial.id));if(raw===null)return {graph:validateGraph(initial),revision:null};const graph=validateGraph(JSON.parse(raw));if(graph.id!==initial.id)throw Error('Graph identity mismatch');return {graph,revision:raw};},
  save(graph,revision){const next=validateGraph(graph),storage=getStorage(),k=key(next.id);if(storage.getItem(k)!==revision)throw Error('Graph changed; reopen before saving');const raw=JSON.stringify(next);storage.setItem(k,raw);return raw;}
 };
}
export function mountGameResearchPanels({datasetPanel,flowchartPanel,source,repository=graphRepository()}){
 const channel=new DataChannel({datasets:[],scopeId:null,revision:null});
 const explorer=createDatasetExplorer(channel);
 datasetPanel.append(explorer);
 const host=element('div'),notice=element('p',{role:'status'});
 let editor=null,projectId=null,latest=null;
 function open(){
  if(!latest?.project)return;
  if(editor?.isDirty()){notice.textContent='Save the current graph before reopening.';return;}
  try{
   const initial=projectRelationshipGraph(latest.project),loaded=repository.read(initial);
   let revision=loaded.revision;
   const next=createFlowchart(loaded.graph,{save:graph=>{if(graph.id!==initial.id)throw Error('Graph identity changed');revision=repository.save(graph,revision);}});
   editor?.dispose();editor=next;projectId=latest.project.id;host.replaceChildren(editor);notice.textContent='Descriptive copy for '+latest.project.name+'; edits do not change game records.';
  }catch(error){notice.textContent=error.message;}
 }
 flowchartPanel.append(button('Open current project graph',{onClick:open}),notice,host);
 const stop=source.subscribe(s=>{
  latest=s;channel.update({scopeId:s.projectId,revision:s.revision,datasets:gameDatasets(s)});
  if(projectId!==s.projectId)notice.textContent=editor?'Graph remains bound to '+projectId+'. Open current project explicitly.':'Open a project graph to begin.';
 });
 return ()=>{stop();explorer.dispose();editor?.dispose();host.remove();notice.remove();};
}
