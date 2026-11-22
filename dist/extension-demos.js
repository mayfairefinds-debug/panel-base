import {userFunctionArea} from './components/user-functions.js';
import {panelHeaderTabs} from './components/panel-header-tabs.js';
import {tabs} from './atoms/layout.js';
import {panelGroupControls} from './components/panel-groups.js';
import {collectionSearch} from './atoms/collection-search.js';
import {itemCollection} from './components/item-collection.js';
import { createTokenPacks } from './components/token-packs.js';
import { EXAMPLE_MONETIZATION_CATALOG } from './presets/monetization.js';
import { createProfileEditor } from './components/profile-editor.js';
import { createCommunicationMethods } from './components/communication-methods.js';
import { connectorDefinition, connectorTools } from './core/connectors.js';
import { PanelWorkspace } from './components/workspace.js';
import {workspaceSettings} from './components/workspace-settings.js';
import './components/panels.js';
import { element, text, link } from './atoms/ui.js';
import { button } from './atoms/inputs.js';
import { stack } from './atoms/layout.js';
import { devicePicker, captureStatus } from './atoms/peripherals.js';
import './atoms/ink.js';
import { informationRow } from './atoms/information-row.js';
import { InputInfoSettings } from './core/input-information.js';
import { Notebook } from './core/notes.js';
import { createNoteView } from './components/note-view.js';
import { createNoteBoard } from './components/note-board.js';
import { attachInputInformation } from './components/input-information.js';
import { inputInformationSettings } from './components/input-settings.js';
export function extensionDemo(entry) {
  if (['note-structure', 'note-view', 'note-board'].includes(entry.id)) {
    const notebook = new Notebook(), first = notebook.capture('text', { text: 'Select a thought and open its in-depth box.' }), second = notebook.capture('text', { text: 'Connect another note, or combine both into a sheet.' });
    notebook.box(first, { kind: 'text', start: 9, end: 16, revisionId: null }, { label: 'A thought' });
    if (entry.id === 'note-structure') {
      const output = element('pre', { style: { whiteSpace: 'pre-wrap', maxHeight: '250px', overflow: 'auto' } });
      const unsubscribe = notebook.subscribe(book => output.textContent = JSON.stringify(book.structure, null, 2));
      return { node: stack([button('Connect example notes', { onClick: () => { if (!notebook.snapshot.structure.links.length) notebook.connectNotes(first, second); } }), output]), dispose: unsubscribe };
    }
    const node = entry.id === 'note-view' ? createNoteView({ notebook, entryId: first }) : createNoteBoard({ notebook });
    return { node, dispose: () => node.dispose() };
  }
  if(entry.id==='user-functions'){
    const area=userFunctionArea();return {node:area,dispose:()=>area.dispose()};
  }
  if(entry.id==='panel-header-tabs'){
    const owner=element('div',{style:{position:'relative',width:'100%',height:'320px'}}),panel=element('base-panel',{id:'header-tabs-example',title:'Context viewer',style:{'--x':'4px','--y':'8px','--w':'480px','--h':'280px'}}),draft=element('input',{'aria-label':'Example context draft',value:'Keep this draft while switching'});
    const views=tabs([{id:'overview',label:'Overview',content:stack([text('A general context viewer can show the current item, note or selection.'),draft])},{id:'details',label:'Details',content:text('The host supplies context. Changing a tab never commits the draft.')}]);
    panel.append(views);owner.append(panel);const binding=panelHeaderTabs(panel,views),workspace=new PanelWorkspace(owner);
    return {node:owner,dispose:()=>{binding.dispose();workspace.dispose();panel.remove();}};
  }
  if(entry.id==='panel-groups'){
    const first=element('base-panel',{id:'example-editor',title:'Text editor',style:{'--x':'4px','--y':'20px','--w':'160px','--h':'150px'}},element('input',{value:'Preserved draft','aria-label':'Grouped draft'})),second=element('base-panel',{id:'example-display',title:'Display',style:{'--x':'170px','--y':'20px','--w':'160px','--h':'150px'}},'Any tool can join a group.');
    const owner=element('div',{style:{position:'relative',width:'100%',height:'420px',overflow:'hidden'}},[first,second]),workspace=new PanelWorkspace(owner,{stackBelow:0});workspace.setGroups([{id:'example-group',label:'Unrelated tools',members:[first.id,second.id],presentation:'tabs'}]);const controls=panelGroupControls(workspace,owner),picker=controls.querySelector('[aria-label="Panel group"]');picker.value='example-group';picker.dispatchEvent(new Event('change'));return {node:stack([controls,owner]),dispose:()=>{controls.dispose();workspace.dispose();first.remove();second.remove();}};
  }
  if(['collection-query','collection-search','item-collection'].includes(entry.id)){
    const fields=[{key:'title',label:'Item'},{key:'category',label:'Category'},{key:'price',label:'Price'}],rows=[{id:'a',title:'Silver ring',category:'Jewelry',price:25},{id:'b',title:'Blue vase',category:'Ceramics',price:40},{id:'c',title:'Gold earrings',category:'Jewelry',price:60}];
    const output=element('output',{},'Try Jewelry or Item:ring, then Enter.');
    const node=entry.id==='item-collection'?itemCollection({fields,rows,label:'Example items',footerCount:true,sortControl:true,initialSort:{key:'price',direction:'desc'},onActivate:id=>output.textContent='Opened '+id,renderCard:id=>element('strong',{},rows.find(r=>r.id===id).title),onInspect:id=>output.textContent='Inspecting '+rows.find(r=>r.id===id).title,onInspectEnd:()=>output.textContent='Inspection ended',renderPreview:id=>stack([element('strong',{},rows.find(r=>r.id===id).title),element('p',{},'Host-supplied preview content. Hover a row or focus its action to inspect it.')])}):collectionSearch({fields,rows,label:'Search example records',onChange:terms=>output.textContent=JSON.stringify(terms)});
    return {node:stack([node,output]),dispose:()=>node.dispose()};
  }
  if (entry.id === 'token-packs') { const node = createTokenPacks({ catalog: EXAMPLE_MONETIZATION_CATALOG, enabled: true }); return { node, dispose: node.dispose }; }
  if (entry.id === 'session-profile') { const node = createProfileEditor({ value: { name: 'Example profile' } }); return { node, dispose: node.dispose }; }
  if (entry.id === 'communication-methods') { const node = createCommunicationMethods(); return { node, dispose: node.dispose }; }
  if (entry.id === 'service-connectors') {
    const definition = connectorDefinition({ id: 'example', title: 'Definition fixture — no account connection', operations: [{
      id: 'list_items', title: 'List items', description: 'Read a bounded page from a host-authorized service', effect: 'read',
      inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 10 } }, required: ['limit'], additionalProperties: false },
      outputSchema: { type: 'object', properties: { items: { type: 'array' } }, required: ['items'], additionalProperties: false },
    }] });
    const output = element('pre', { style: { maxHeight: '200px', overflow: 'auto', whiteSpace: 'pre-wrap' } }, JSON.stringify(definition, null, 2));
    return { node: stack([text('Definition fixture only. No login, account data or network requests. A trusted host enables execution.'), button('Show AI tool metadata', { onClick: () => output.textContent = JSON.stringify(connectorTools(definition, ['list_items']), null, 2) }), output]), dispose() {} };
  }
  if(entry.id==='panel-responsive'){
    const output=element('output',{},'Resize or dock the panel; the same input and item controls remain mounted.');
    const draft=element('input',{'aria-label':'Adaptive panel draft',value:'Keep this unsaved draft','data-atom':'input'});
    const records=itemCollection({label:'Responsive example',rows:[{id:'sample',title:'Example object',price:25}],fields:[{key:'title',label:'Item'},{key:'price',label:'Price'}],renderPreview:()=>element('p',{},'Details are supplied on inspection.')});
    const panel=element('base-panel',{id:'adaptive-tool',title:'Adaptive tool',style:{'--x':'10px','--y':'20px','--w':'460px','--h':'330px'}},stack([draft,records]));
    const owner=element('div',{style:{position:'relative',width:'100%',height:'440px',overflow:'hidden'}},panel),workspace=new PanelWorkspace(owner,{stackBelow:0});
    panel.addEventListener('panel-layout',event=>{output.textContent=`${event.detail.placement}: ${event.detail.width} × ${event.detail.height} · ${event.detail.size}`;});
    let saved;const controls=stack([button('Save example layout',{onClick:()=>{saved=workspace.snapshot();output.textContent='Example geometry saved in memory.';}}),button('Restore example layout',{onClick:()=>{if(saved)workspace.applyLayout(saved);}})],{direction:'row'});
    const settings=workspaceSettings(workspace,owner);
    return {node:stack([settings,controls,owner,output]),dispose:()=>{settings.dispose();workspace.dispose();records.dispose();panel.remove();}};
  }
  if (entry.id === 'panel-bars') {
    const input = element('input', { value: 'This draft stays with the panel', 'aria-label': 'Movable panel draft', 'data-atom': 'input' });
    const panel = element('base-panel', { title: 'Reusable tool', placement: 'bar', style: { '--bar-preferred-width': '280px', '--w': '300px', '--h': '160px' } }, input);
    const endPanel = element('base-panel', { title: 'Example end position', placement: 'bar', 'bar-align': 'end', style: { '--bar-preferred-width': '90px', '--w': '260px', '--h': '120px' } }, text('Example'));
    const owner = element('div', { 'data-panel-bars': '', style: { position: 'relative', height: '260px', width: '100%' } }, [panel, endPanel]);
    const workspace = new PanelWorkspace(owner, { stackBelow: 0 });
    const node = stack([text('Drag the grip out of the bar and back. Use the location menu or ArrowDown on the bar grip to float.'), owner]);
    return { node, dispose: () => workspace.dispose() };
  }
  if (entry.id === 'information-row') { const output = element('output', {}, 'Double-click the value or choose Edit'); return { node: stack([informationRow({ label: 'Example information', value: 'Editable value', editable: true, onEdit: () => output.value = 'Edit requested; the source owner chooses how to apply it.' }), output]), dispose() {} }; }
  if (entry.id === 'input-information') { const input = element('input', { value: 'Inspect or edit this field', 'aria-label': 'Information example' }), root = stack([input]); const binding = attachInputInformation(input, { key: 'information-example', label: 'Example field', settings: new InputInfoSettings({ multimodal: false }) }); return { node: root, dispose: () => binding.dispose() }; }
  if (entry.id === 'input-settings') { const root = inputInformationSettings(new InputInfoSettings()); return { node: root, dispose: root.dispose }; }
  if (entry.id === 'ink-pad') { const pad = element('base-ink-pad'); const output = element('output', {}, '0 strokes'); pad.addEventListener('ink-change', event => output.value = `${event.detail.strokes.length} strokes retained in this draft`); return { node: stack([pad, button('Undo', { onClick: () => pad.undo() }), output]), dispose() {} }; }
  if (entry.id === 'device-picker') return { node: devicePicker({ kind: 'audioinput', devices: [{ kind: 'audioinput', deviceId: 'example', label: 'Example device (fixture)' }] }), dispose() {} };
  if (entry.id === 'capture-status') { const status = captureStatus(), states = ['idle', 'requesting', 'recording', 'preview', 'processing']; let i = 0; return { node: stack([status, button('Next example state', { onClick: () => status.update({ state: states[++i % states.length], detail: 'UI fixture; no hardware active' }) })]), dispose() {} }; }
  return { node: stack([text(entry.description), link(entry.id === 'note-widget' ? 'Open the note program →' : entry.demoPage ? 'Try information & input →' : 'Try in the input lab →', entry.demoPage || (entry.id === 'note-widget' ? 'notes.html' : 'peripherals.html'))]), dispose() {} };
}
