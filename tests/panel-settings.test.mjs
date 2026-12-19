import test from 'node:test';import assert from 'node:assert/strict';
import {panelLayout} from '../dist/core/panel-settings.js';
import {panelSettingsRepository} from '../dist/platform/panel-settings.js';
const a={userId:'user-a',workspaceId:'workspace-a'},b={userId:'user-b',workspaceId:'workspace-a'};
test('panel settings retain only validated geometry and isolate user/workspace keys',()=>{
 const data=new Map(),storage=()=>({getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value)}),repo=panelSettingsRepository({storage});
 repo.write(a,{version:1,groups:[{id:'work',label:'Working group',members:['review']}],panels:[{id:'review',edge:'right',w:'500px',title:'PRIVATE',text:'PRIVATE',accessToken:'PRIVATE'}]});
 assert.equal(repo.read(a).panels[0].edge,'right');assert.deepEqual(repo.read(a).groups[0].members,['review']);assert.equal(repo.read(b),null);assert.equal(repo.read({...a,workspaceId:'workspace-b'}),null);assert(![...data.values()].join().includes('PRIVATE'));
 assert.throws(()=>repo.read({userId:'',workspaceId:'x'}),TypeError);
 const invalid=panelLayout({version:1,panels:[{id:'review',w:'url(evil)',edge:'unknown'}]});assert.equal(invalid.panels[0].w,null);assert.equal(invalid.panels[0].edge,null);
 assert.throws(()=>panelLayout({version:1,panels:[{id:'a'},{id:'a'}]}),TypeError);
});
import {bindPanelSettings} from '../dist/platform/panel-settings.js';
test('settings adapter applies defaults then saved geometry and never saves disconnected scopes',()=>{
 const root=new EventTarget(),writes=[],errors=[];let state={version:1,panels:[{id:'tool',edge:null}]};
 const workspace={snapshot:()=>structuredClone(state),applyLayout:value=>{state=structuredClone(value);root.dispatchEvent(new Event('panel-change'));}};
 const repository={read:()=>({version:1,panels:[{id:'tool',edge:'left'}]}),write:(scope,value)=>writes.push([scope,value])};
 const binding=bindPanelSettings({root,workspace,repository,defaults:{tool:{edge:'right'}},onError:text=>errors.push(text)});
 root.dispatchEvent(new Event('panel-change'));assert.equal(writes.length,0);binding.connect(a);assert.equal(state.panels[0].edge,'left');assert.equal(writes.length,0);
 root.dispatchEvent(new Event('panel-change'));assert.equal(writes.length,1);binding.disconnect();const count=writes.length;root.dispatchEvent(new Event('panel-change'));assert.equal(writes.length,count);binding.dispose();assert.deepEqual(errors,[]);
});

test('workspace preferences validate and persist without changing legacy panel snapshots',()=>{
 const old=panelLayout({version:1,panels:[{id:'tool',minimized:true}]});assert.equal(old.workspace.minimizeTo,'icons-bottom');assert.equal(old.panels[0].minimized,true);
 const saved=panelLayout({version:1,workspace:{minimizeTo:'flyout-left',accessToken:'PRIVATE'},panels:[]});assert.deepEqual(saved.workspace,{minimizeTo:'flyout-left'});
 assert.equal(panelLayout({...saved,workspace:{minimizeTo:'untrusted'}}).workspace.minimizeTo,'icons-bottom');
 const data=new Map(),repo=panelSettingsRepository({storage:()=>({getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)})});repo.write(a,saved);assert.equal(repo.read(a).workspace.minimizeTo,'flyout-left');assert.equal(repo.read(b),null);
});

test('named configuration scopes restore independent layouts on A to B to A without replacing content',()=>{
 const root=new EventTarget(),data=new Map(),writes=[],errors=[];
 const repo=panelSettingsRepository({storage:()=>({getItem:k=>data.get(k)||null,setItem:(k,v)=>{writes.push(k);data.set(k,v);}})});
 const scopeA={userId:'local-owner',workspaceId:'configuration-a'},scopeB={userId:'local-owner',workspaceId:'configuration-b'};
 const mountedContent={draft:'unsaved work'};
 let state={version:1,panels:[{id:'tool',edge:'right'}]};
 const workspace={content:mountedContent,snapshot:()=>structuredClone(state),applyLayout:value=>{state=structuredClone(value);root.dispatchEvent(new Event('panel-change'));}};
 const binding=bindPanelSettings({root,workspace,repository:repo,onError:e=>errors.push(e)});
 const move=edge=>{state.panels[0].edge=edge;root.dispatchEvent(new Event('panel-change'));};
 binding.connect(scopeA);move('left');binding.disconnect();
 const beforeB=writes.length;
 binding.connect(scopeB);assert.equal(state.panels[0].edge,'right');assert.equal(writes.length,beforeB);
 move('bottom');binding.disconnect();
 const beforeA=writes.length;
 binding.connect(scopeA);assert.equal(state.panels[0].edge,'left');assert.equal(writes.length,beforeA);
 assert.equal(repo.read(scopeB).panels[0].edge,'bottom');
 assert.strictEqual(workspace.content,mountedContent);assert.equal(workspace.content.draft,'unsaved work');
 binding.dispose();assert.deepEqual(errors,[]);
});
