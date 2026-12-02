import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,validateState,contextMessages,createChatSession} from '../dist/ai-chat/session.js';
import {Notebook,entryText} from '../dist/core/notes.js';

function fixture({state=initialState(),infer=async()=>({text:'Labelled deterministic fixture response'}),fail=false}={}){
 let saved=structuredClone(state);const store={save:async(next,expected)=>{if(fail)throw Error('Storage full');assert.equal(expected,saved.revision);saved=structuredClone(next);}};
 return {session:createChatSession({state,store,infer}),saved:()=>saved};
}
test('actual turns persist separately from derived revisions and reload',async()=>{
 const state=initialState();state.settings.reflectEvery=0;const {session,saved}=fixture({state});await session.send('Hello');
 assert.equal(saved().experience.length,2);assert.equal(saved().experience[1].replyTo,saved().experience[0].id);assert.equal(saved().draft,'');
 const reopened=fixture({state:saved()}).session;assert.deepEqual(reopened.snapshot,session.snapshot);
});
test('failed storage never invokes inference or publishes a turn',async()=>{
 let called=false;const {session}=fixture({fail:true,infer:async()=>{called=true;}});await assert.rejects(session.send('Hello'),/Storage full/);assert.equal(called,false);assert.equal(session.snapshot.experience.length,0);
});
test('cancel fences late output, retains input and releases sequential slot',async()=>{
 let complete;const state=initialState();state.settings.reflectEvery=0;
 const {session}=fixture({state,infer:()=>new Promise(resolve=>{complete=resolve;})});
 const task=session.send('Keep me');await new Promise(r=>setTimeout(r,10));await assert.rejects(session.send('other'),/active/);session.cancel();complete({text:'late'});await assert.rejects(task,/cancelled/);assert.equal(session.snapshot.draft,'Keep me');assert.equal(session.snapshot.experience.length,1);assert.equal(session.busy,false);
});
test('learning validates JSON, preserves owner corrections and records evidence',async()=>{
 const state=initialState(),book=new Notebook(state.notes),entry=book.snapshot.entries[0];book.revise(entry.id,'Owner says: prefer short replies');state.notes=book.snapshot;
 let calls=0;const {session}=fixture({state,infer:async()=>({text:++calls===1?'Hello':JSON.stringify({understanding:'Guess: likes long replies',self:'Guess: ask questions'})})});await session.send('Hello');
 assert.equal(entryText(session.snapshot.notes.entries[0]),'Owner says: prefer short replies');assert.equal(entryText(session.snapshot.notes.entries[1]),'Guess: ask questions');assert.deepEqual(session.snapshot.reflections[0].skipped,['understanding']);assert.equal(session.snapshot.reflections[0].evidence.length,2);
 const invalid=session.snapshot;invalid.reflections[0].revisions[0].revisionId='foreign';assert.throws(()=>validateState(invalid),/revision reference/);
});
test('invalid reflection does not corrupt memory or erase completed response',async()=>{
 let calls=0;const {session}=fixture({infer:async()=>({text:++calls===1?'Hello':'invalid JSON'})});const before=session.snapshot.notes;await session.send('hello');assert.deepEqual(session.snapshot.notes,before);assert.equal(session.snapshot.reflections[0].status,'rejected');assert.equal(session.snapshot.experience.length,2);
});
test('stale Notes editor save rejects; backups validate evidence and settings',async()=>{
 const {session}=fixture();const before=session.snapshot.notes;const book=new Notebook(before);book.revise(book.snapshot.entries[0].id,'Correction');await session.saveNotes(book.snapshot,before);await assert.rejects(session.saveNotes(before,before),/Memory changed/);
 const bad=session.snapshot;bad.settings.threads=99;assert.throws(()=>validateState(bad),/settings/);
 const incoming=initialState();await session.restore(incoming);assert.equal(session.snapshot.experience.length,0);
});
test('independent sessions, bounded paired context and failed inference retain committed experience',async()=>{
 const a=fixture(),b=fixture();await a.session.setDraft('one');assert.equal(b.session.snapshot.draft,'');
 const state=initialState();for(let i=0;i<100;i++){state.experience.push({id:'u'+i,role:'user',text:'u'.repeat(200),at:new Date().toISOString()},{id:'a'+i,role:'assistant',text:'a'.repeat(200),replyTo:'u'+i,at:new Date().toISOString()});}
 assert.ok(contextMessages(state,'next').length<=10);assert.equal(contextMessages(state,'next')[1].role,'user');
 const book=new Notebook(state.notes);book.revise(book.snapshot.entries[0].id,'x'.repeat(2400));book.revise(book.snapshot.entries[1].id,'y'.repeat(2400));state.notes=book.snapshot;
 assert.ok(contextMessages(state,'z'.repeat(4000)).reduce((n,m)=>n+m.content.length,0)<=6000);
 const failed=fixture({infer:async()=>{throw Error('No model');}});await assert.rejects(failed.session.send('retained'),/No model/);assert.equal(failed.session.snapshot.experience.length,1);assert.equal(failed.session.snapshot.draft,'retained');
});
test('newer composer draft survives successful completion',async()=>{
 let complete;const state=initialState();state.settings.reflectEvery=0;const {session}=fixture({state,infer:()=>new Promise(resolve=>complete=resolve)});
 const task=session.send('first');await new Promise(r=>setTimeout(r,0));await session.setDraft('next draft');complete({text:'response'});await task;assert.equal(session.snapshot.draft,'next draft');
});
test('existing Notes cuts and owner revert revisions remain valid memory',async()=>{
 const {session}=fixture();const before=session.snapshot.notes, book=new Notebook(before),e=book.snapshot.entries[0];book.cut(e.id,{kind:'text',start:0,end:5,revisionId:null});await session.saveNotes(book.snapshot,before);assert.equal(session.snapshot.notes.entries.length,3);
 const next=new Notebook(session.snapshot.notes);next.revise(e.id,e.source.text);await session.saveNotes(next.snapshot,session.snapshot.notes);assert.equal(entryText(session.snapshot.notes.entries[0]),e.source.text);
});
