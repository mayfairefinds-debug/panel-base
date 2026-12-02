import {element} from '../atoms/ui.js';
import {button,input,field,select} from '../atoms/inputs.js';
import {Notebook,entryText} from '../core/notes.js';
import {createNoteView} from '../components/note-view.js';
import {PanelWorkspace} from '../components/workspace.js';
import '../components/panels.js';
import {initialState,validateState,createChatSession} from './session.js';
import {androidHost} from './host.js';
import {createChatView} from './view.js';

const status=document.querySelector('#aic-status'), owner=document.querySelector('#aic-workspace');
const cleanups=[],panels=new Map(); let session,chat,refresh=()=>{};
const report=error=>{status.textContent=error.message??String(error);};
const attempt=fn=>async()=>{try{await fn();}catch(e){report(e);}};
function panel(id,title,node,visible=false) {
  const p=element('base-panel',{title,resizable:true,hidden:!visible,id:'aic-'+id},node);p.style.setProperty('--x','12px');p.style.setProperty('--y','8px');owner.append(p);panels.set(id,p);
  document.querySelector('#aic-nav').append(button(title,{onClick:()=>{for(const other of panels.values())other.hidden=other!==p;p.hidden=false;if(p.hasAttribute('edge'))p.setAttribute('open','');else p.restore();refresh(id);}}));
  return p;
}
try {
  const host=androidHost();cleanups.push(()=>host.dispose());
  const state=await host.load()??initialState();validateState(state);
  session=createChatSession({state,store:host,infer:host.infer,onChange:(next,busy)=>{chat?.render(next,busy);}});
  cleanups.push(()=>session.dispose());chat=createChatView({session});cleanups.push(()=>chat.dispose());
  panel('chat','Chat',chat.node,true);chat.render(state,false);
  const history=element('section');panel('history','History',history);
  const memoryRoot=element('section',{'data-memory':''});panel('memory','Understanding & self',memoryRoot);
  const reflections=element('section');panel('reflections','Reflection',reflections);
  const settings=element('section');panel('settings','Model & settings',settings);
  const backups=element('section',{},[
    element('p',{},'Backups contain conversation, memory revisions, editing drafts and settings. Model weights are separate. Keep backups private. Restore replaces this app’s memory; export first.'),
    button('Export backup',{onClick:attempt(()=>host.backup(session.snapshot))}),
    button('Choose backup to restore',{onClick:attempt(async()=>{if(session.busy)throw Error('Cancel inference before restore');const backup=await host.restore();if(backup){validateState(backup);if(!confirm('Replace conversation and memory with this backup? Export your current copy first.'))return;await session.restore(backup);memoryCleanup();memoryRoot.replaceChildren();chat.render(session.snapshot,false);report('Backup restored');}})})]);panel('backup','Backup',backups);
  let memoryCleanup=()=>{};
  cleanups.push(()=>memoryCleanup());
  function editMemory(){
    memoryCleanup();const base=session.snapshot.notes, notebook=new Notebook(base), tools=[];
    memoryRoot.replaceChildren(element('p',{},'Owner edits override automatic learning and lock that note against future AI rewrites. Apply text in Notes, then Save memory. Reverting creates a new owner revision.'));
    for(const entry of notebook.snapshot.entries){
      const tool=createNoteView({notebook,entryId:entry.id});tools.push(tool);
      const revisions=select([{value:'',label:'Preserved original'},...entry.revisions.map(r=>({value:r.id,label:r.createdAt+' · '+r.provider}))],{label:entry.source.slot+' history'});
      memoryRoot.append(element('h3',{},entry.source.slot??'Owner cut note'),tool,revisions,button('Revert as owner revision',{onClick:attempt(()=>{const current=notebook.snapshot.entries.find(e=>e.id===entry.id);const text=revisions.value?current.revisions.find(r=>r.id===revisions.value).text:current.source.text;notebook.revise(entry.id,text,{origin:'manual',provider:'User'});})}));
    }
    memoryRoot.append(button('Save memory',{onClick:attempt(async()=>{await session.saveNotes(notebook.snapshot,base);report('Memory saved');editMemory();})}),button('Reload saved memory',{onClick:editMemory}));
    memoryCleanup=()=>tools.forEach(tool=>tool.dispose());
  }
  refresh=id=>{
    if(id==='history')history.replaceChildren(...session.snapshot.experience.map(t=>element('p',{},`${t.at} [${t.id}] ${t.role}: ${t.text}`)));
    if(id==='memory' && !memoryRoot.children.length)editMemory();
    if(id==='reflections')reflections.replaceChildren(button('Reflect now',{onClick:attempt(async()=>{await session.reflect();refresh('reflections');})}),element('p',{},'Learning is derived context, not weight training. Failed or invalid proposals leave memory unchanged. Evidence IDs refer to History.'),...session.snapshot.reflections.slice().reverse().map(r=>element('pre',{},JSON.stringify(r,null,2))));
    if(id==='settings')attempt(async()=>{
      const info=await host.models(), s=session.snapshot.settings;
      const model=select([{value:'',label:'No model selected'},...info.models.map(m=>({value:m.id,label:m.name+' · '+Math.round(m.bytes/1048576)+' MiB'}))],{value:info.selected,label:'Local model'});
      const threads=input({type:'number',min:1,max:8,value:s.threads}),cadence=input({type:'number',min:0,max:20,value:s.reflectEvery}),tokens=input({type:'number',min:64,max:512,value:s.maxTokens});
      const context=select([1024,2048,4096].map(n=>({value:String(n),label:String(n)})),{value:String(s.context),label:'Context tokens'});
      settings.replaceChildren(element('p',{},'Import a small GGUF downloaded to your phone. Start with Qwen2.5 1.5B Instruct Q4_K_M; use a smaller supported GGUF if RAM is insufficient. One model runs at a time. Text input only; speech recognition is not bundled.'),model,
        button('Use selected model',{onClick:attempt(async()=>{if(session.busy)throw Error('Cancel inference first');await host.selectModel(model.value);report('Model selected; it loads on next message');})}),
        button('Import GGUF file',{onClick:attempt(async()=>{if(session.busy)throw Error('Cancel inference first');report('Importing model…');await host.importModel();refresh('settings');report('Model imported');})}),
        field('CPU threads',threads),field('Reflect every completed replies (0 = manual)',cadence),field('Maximum reply tokens',tokens),field('Context tokens',context),
        button('Save settings',{onClick:attempt(async()=>{await session.settings({threads:+threads.value,reflectEvery:+cadence.value,maxTokens:+tokens.value,context:+context.value});report('Settings saved');})}));
    })();
  };
  const workspace=new PanelWorkspace(owner);cleanups.push(()=>workspace.dispose());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)session.cancel();});
  window.addEventListener('pagehide',()=>cleanups.reverse().forEach(dispose=>dispose()),{once:true});
  report('Offline · memory loaded');
} catch(e){report(e);owner.append(element('p',{},e.message));}
