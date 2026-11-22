import test from 'node:test';
import assert from 'node:assert/strict';
import {newInvestigation,recordTest,setStage,addClipMarker,evidenceCounts,episodeOverlay,INVESTIGATION_STAGES} from '../dist/merchant/investigation-episode.js';

test('ring episode begins with eight stages and applicable tests',()=>{
 const e=newInvestigation({number:1,itemType:'ring',title:'Mystery ring'});
 assert.equal(INVESTIGATION_STAGES.length,8);
 assert.equal(e.stage,1);
 assert.equal(e.poll.votesHidden,true);
 assert.ok(e.tests.some(t=>t.id==='magnet'));
 assert.equal(evidenceCounts(e).tested,0);
});
test('test observations are retained separately from hypotheses',()=>{
 const e=newInvestigation();
 const next=recordTest(e,'magnet',{status:'inconclusive',reading:'No attraction',hypothesis:'solid gold',observation:'Magnet did not move'});
 assert.equal(next.tests.find(t=>t.id==='magnet').reading,'No attraction');
 assert.equal(e.tests.find(t=>t.id==='magnet').status,'not-tested');
 assert.equal(evidenceCounts(next).inconclusive,1);
});
test('invalid stage, test and clip markers reject',()=>{
 const e=newInvestigation();
 assert.throws(()=>setStage(e,9));
 assert.throws(()=>recordTest(e,'made-up',{status:'supports'}));
 assert.throws(()=>addClipMarker(e,{atSeconds:-1}));
});
test('overlay projection contains no hidden assessment changes',()=>{
 const e=setStage(addClipMarker(newInvestigation({number:12,itemType:'necklace'}),{label:'UV response',atSeconds:30}),5);
 const view=episodeOverlay(e);
 assert.equal(view.title,'Mystery #012');
 assert.equal(view.stageLabel,'Run and record tests');
 assert.equal(e.clips.length,1);
});
