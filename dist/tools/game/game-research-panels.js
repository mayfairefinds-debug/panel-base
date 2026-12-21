import {DataChannel} from '../../core/data.js';
import {createDatasetExplorer} from '../../components/dataset-explorer.js';
import {createFlowchart} from '../../components/flowchart.js';
import {validateGraph} from '../../core/descriptive-graph.js';
import {element} from '../../atoms/ui.js';
import {button,input} from '../../atoms/inputs.js';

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
export function mountGameResearchPanels({datasetPanel,flowchartPanel,source}){
 const channel=new DataChannel({datasets:[],scopeId:null,revision:null});
 const explorer=createDatasetExplorer(channel);
 datasetPanel.append(explorer);
 const host=element('div'),notice=element('p',{role:'status'});
 let editor=null,projectId=null,latest=null;
 function open(){
  if(!latest?.project)return;
  if(editor?.isDirty()){notice.textContent='Save the current graph before reopening.';return;}
  try{
   const initial=projectRelationshipGraph(latest.project),graph=latest.project.graphs.find(g=>g.id===initial.id)??initial;
   let target=latest;
   const next=createFlowchart(graph,{revision:target.revision,save:(graph,{expectedRevision})=>{
    if(graph.id!==initial.id||target.revision!==expectedRevision)throw Error('Graph identity or revision changed');
    if(!source.edit(target,{type:'graph',graph}))throw Error('Project changed or storage failed; draft retained. Reopen after preserving edits.');
    target=source.snapshot;return {graphId:graph.id,revision:target.revision};
   }});
   editor?.dispose();editor=next;projectId=latest.project.id;host.replaceChildren(editor);notice.textContent='Descriptive copy for '+latest.project.name+'; edits do not change game records.';
  }catch(error){notice.textContent=error.message;}
 }
 const draftExport=input({type:'textarea',rows:4,readonly:true,'aria-label':'Graph draft export'});
 const openButton=button('Open current project graph',{onClick:open});
 const exportButton=button('Export graph draft',{onClick:()=>{draftExport.value=editor?JSON.stringify(editor.snapshot()):'';}});
 const discardButton=button('Discard graph draft and reopen',{onClick:()=>{editor?.dispose();editor=null;open();}});
 flowchartPanel.append(openButton,exportButton,discardButton,notice,host,draftExport);
 const stop=source.subscribe(s=>{
  latest=s;channel.update({scopeId:s.projectId,revision:s.revision,datasets:gameDatasets(s)});
  if(projectId!==s.projectId)notice.textContent=editor?'Graph remains bound to '+projectId+'. Open current project explicitly.':'Open a project graph to begin.';
 });
 return ()=>{stop();explorer.dispose();editor?.dispose();host.remove();notice.remove();openButton.remove();exportButton.remove();discardButton.remove();draftExport.remove();};
}
