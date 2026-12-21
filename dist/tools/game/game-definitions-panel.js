import {element} from '../../atoms/ui.js';
import {input,field,button,select} from '../../atoms/inputs.js';
import {itemCollection} from '../../components/item-collection.js';
import {GAME_KINDS,GAME_FIELDS,definitionReferences} from './game-definitions.js';
import {gameFields} from './game-fields.js';
import {mountGameInspectorPanel} from './game-inspector-panel.js';
export function mountGameDefinitionsPanel(panel,source,{kinds=GAME_KINDS,label='Definitions'}={}){
 let snapshot,form,revisionTarget,dirty=false,projectId,activeKind=kinds[0];
 const kind=select(kinds,{label:'Definition kind'}),name=input({'aria-label':'Definition name',maxlength:120}),description=input({type:'textarea','aria-label':'Definition description',rows:3}),editor=element('div'),status=element('output',{role:'status'});
 function build(){kindDrafts?.delete(projectId+':'+activeKind);form=gameFields(GAME_FIELDS[kind.value],{},snapshot?.project?.records||[],markDirty);editor.replaceChildren(form.root);dirty=false;revisionTarget=snapshot;}
 function markDirty(){if(!dirty)revisionTarget=snapshot;dirty=true;}
 name.addEventListener('input',markDirty);description.addEventListener('input',markDirty);
 const create=button('Create definition',{onClick:()=>{
  if(!snapshot?.project)return;
  const record={id:source.newId(),kind:kind.value,name:name.value.trim(),description:description.value,properties:form.read(),references:[]};
  if(source.edit(dirty?revisionTarget:snapshot,{type:'record',record})){dirty=false;name.value=description.value='';build();}else status.textContent=source.snapshot.message;
 }});
 const collection=itemCollection({label,fields:[{key:'name',label:'Name',type:'text'},{key:'kind',label:'Kind',type:'text'},{key:'links',label:'Linked records',type:'number'}],rows:[],allowCards:false,paginate:true,pageSize:15,onActivate:id=>source.selectRecord(snapshot,id)});
 const editHost=element('details',{},[element('summary',{},'Selected record properties')]);
 const root=element('section',{className:'section-content'},[collection,element('details',{open:true},[element('summary',{},'Create '+label.toLowerCase()),field('Kind',kind),field('Name',name),field('Description',description),editor,create,button('Review new definition target',{onClick:()=>{if(!snapshot.project||revisionTarget?.projectId!==snapshot.projectId||revisionTarget?.bindingIdentity!==snapshot.bindingIdentity){status.textContent='Return to the draft project before reviewing.';return;}revisionTarget=snapshot;status.textContent='Reviewed current project and context. Create will validate references against revision '+snapshot.revision+'.';}}),button('Reset new definition draft',{onClick:()=>{name.value=description.value='';build();status.textContent='New definition draft reset.';}})]),editHost,status]);panel.append(root);
 const drafts=new Map(),kindDrafts=new Map();
 function remember(){if(projectId)kindDrafts.set(projectId+':'+activeKind,{name:name.value,description:description.value,values:form?.read(),target:revisionTarget,dirty});}
 function restore(){const d=kindDrafts.get(projectId+':'+activeKind);name.value=d?.name||'';description.value=d?.description||'';form=gameFields(GAME_FIELDS[activeKind],d?.values||{},snapshot?.project?.records||[],markDirty);editor.replaceChildren(form.root);revisionTarget=d?.target||snapshot;dirty=d?.dirty||false;}
 kind.addEventListener('change',()=>{remember();activeKind=kind.value;restore();});
 const stop=source.subscribe(s=>{
  if(projectId!==s.projectId){remember();if(projectId)drafts.set(projectId,{kind:kind.value,name:name.value,description:description.value,values:form?.read(),target:revisionTarget,dirty});
   projectId=s.projectId;snapshot=s;const d=drafts.get(projectId);kind.value=d?.kind||kinds[0];activeKind=kind.value;name.value=d?.name||'';description.value=d?.description||'';
   form=gameFields(GAME_FIELDS[kind.value],d?.values||{},s.project?.records||[],markDirty);editor.replaceChildren(form.root);revisionTarget=d?.target||s;dirty=d?.dirty||false;restore();
  }
  const changed=snapshot?.revision!==s.revision;snapshot=s;create.disabled=!s.project||s.blocked;
  if(!form)build();
  if(!dirty&&changed){form=gameFields(GAME_FIELDS[kind.value],{},s.project?.records||[],markDirty);editor.replaceChildren(form.root);}
  collection.update({rows:(s.project?.records||[]).filter(r=>kinds.includes(r.kind)).map(r=>({id:r.id,name:r.name,kind:r.kind,links:definitionReferences(r).length}))});
  status.textContent=dirty&&revisionTarget.revision!==s.revision?'Draft retained at an older revision. Reset and review before creating.':s.message;
 });
 const stopEditor=mountGameInspectorPanel(editHost,source);
 return ()=>{stop();stopEditor();collection.dispose();drafts.clear();kindDrafts.clear();root.remove();};
}
