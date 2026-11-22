import test from 'node:test';import assert from 'node:assert/strict';
import {panelGroups,linkedPanels,groupDelta,attachedPositions} from '../dist/core/panel-groups.js';
import {panelLayout} from '../dist/core/panel-settings.js';
test('logical groups preserve only explicit membership/spatial policy and validate identities',()=>{
 const groups=panelGroups([{id:'work',label:' Work ',members:['editor','chart'],extra:'PRIVATE'}]);assert.deepEqual(groups,[{id:'work',label:'Work',members:['editor','chart'],locked:false,attachment:'none'}]);
 assert.deepEqual(linkedPanels(groups,'editor'),['editor']);assert.deepEqual(linkedPanels([{...groups[0],locked:true}],'editor'),['editor','chart']);
 assert.throws(()=>panelGroups([{id:'a',label:'A',members:['one','one']}]),TypeError);
 assert.equal(panelLayout({version:1,panels:[]}).groups.length,0);assert.equal(panelLayout({version:1,panels:[{id:'editor'},{id:'chart'}],groups}).groups[0].label,'Work');
});
test('locked movement clamps the whole arrangement without changing its offsets',()=>{
 const rects=[{x:10,y:50,width:100,height:100},{x:130,y:70,width:100,height:100}];
 assert.deepEqual(groupDelta(rects,1000,-1000,{width:300,height:400,top:40}),{x:70,y:-10});
 assert.deepEqual(groupDelta(rects,-1000,1000,{width:300,height:400,top:40}),{x:-10,y:230});
});
test('attachment is independent of membership and wraps/rejects against actual owner bounds',()=>{
 const rects=Array.from({length:3},()=>({x:10,y:40,width:100,height:80}));
 assert.deepEqual(attachedPositions(rects,{width:220,height:300,top:20}),[{x:10,y:40},{x:110,y:40},{x:10,y:120}]);
 assert.throws(()=>attachedPositions(rects,{width:100,height:100}),/fit/);
});

test('tabbed groups retain explicit active identity and reject conflicting spatial ownership',()=>{
 const raw={id:'views',label:'Views',members:['editor','chart'],presentation:'tabs',active:'chart',locked:true,attachment:'row'};
 const [group]=panelGroups([raw]);assert.equal(group.active,'chart');assert.equal(group.locked,false);assert.equal(group.attachment,'none');
 assert.equal(panelGroups([{...raw,active:'missing'}])[0].active,'editor');
 assert.throws(()=>panelGroups([raw,{id:'other',label:'Other',members:['chart'],presentation:'tabs'}]),/another/);
 assert.throws(()=>panelGroups([raw,{id:'other',label:'Other',members:['chart'],locked:true}]),/another/);
 assert.equal(panelGroups([raw,{id:'other',label:'Other',members:['chart']}]).length,2);
 assert.equal(panelLayout({version:1,panels:[{id:'editor'},{id:'chart'}],groups:[raw]}).groups[0].active,'chart');
});
