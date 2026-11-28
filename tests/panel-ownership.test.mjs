import test from 'node:test';
import assert from 'node:assert/strict';
import {flyoutPlacement,ownedFlyoutRect} from '../dist/core/panel-geometry.js';
const owner={x:300,y:250,width:200,height:180},bounds={left:0,top:40,right:900,bottom:800};
test('all four owner edges support inward/outward depth and full span without changing configuration',()=>{
 for(const edge of ['left','right','top','bottom'])for(const direction of ['inward','outward']){
  const config=flyoutPlacement({edge,direction,depth:80}),before=JSON.stringify(config),result=ownedFlyoutRect(owner,bounds,config);
  const side=['left','right'].includes(edge),near=['left','top'].includes(edge),anchor=side?owner.x+(near?0:owner.width):owner.y+(near?0:owner.height),travel=(near?-1:1)*(direction==='outward'?1:-1);
  assert.equal(side?result.rect.x:result.rect.y,travel>0?anchor:anchor-80);
  assert.equal(side?result.rect.width:result.rect.height,80);assert.equal(side?result.rect.height:result.rect.width,side?owner.height:owner.width);
  assert.equal(side?result.close.x:result.close.y,-travel*80);assert(result.usable);assert.equal(JSON.stringify(config),before);
 }
});
test('partial spans support pixels and ratios, start/center/end alignment and signed offsets',()=>{
 for(const unit of ['px','ratio'])for(const [align,factor]of [['start',0],['center',.5],['end',1]]){
  const config={edge:'top',span:{unit,value:unit==='px'?100:.5},align,offset:-7,depth:60};
  const result=ownedFlyoutRect(owner,bounds,config);assert.equal(result.rect.width,100);assert.equal(result.rect.x,owner.x+100*factor-7);
 }
 assert.equal(ownedFlyoutRect({...owner,width:400},bounds,{edge:'top',span:{unit:'ratio',value:.5}}).rect.width,200);
});
test('workspace constraints shrink without flipping; requested dimensions recover; tabs stay bounded',()=>{
 const config=flyoutPlacement({edge:'right',depth:280,span:{unit:'px',value:800},align:'end',offset:99});
 const small=ownedFlyoutRect(owner,{...bounds,right:530,bottom:400},config);
 assert.equal(small.rect.width,30);assert.equal(small.rect.height,360);
 const restored=ownedFlyoutRect(owner,bounds,config);assert.equal(restored.rect.width,280);assert.equal(config.depth,280);
 const empty=ownedFlyoutRect(owner,{...bounds,right:500},config);assert.equal(empty.usable,false);assert.equal(empty.rect.width,0);
 for(const tab of [empty.openTab,empty.closedTab]){assert(tab.x>=0&&tab.x+28<=500);assert(tab.y>=40&&tab.y+80<=800);}
 assert(Object.isFrozen(config.span));assert(Object.isFrozen(restored.rect));
});
test('placement and geometry reject malformed or nonfinite public input',()=>{
 for(const value of [{edge:'diagonal'},{direction:'auto'},{align:'middle'},{depth:0},{depth:Infinity},{offset:NaN},{span:.5},{span:{unit:'ratio',value:2}},{span:{unit:'px',value:-1}},{extra:true}])assert.throws(()=>flyoutPlacement(value),TypeError);
 assert.throws(()=>ownedFlyoutRect(owner,{...bounds,right:-1},{}),TypeError);
 assert.throws(()=>ownedFlyoutRect({...owner,width:NaN},bounds,{}),TypeError);
});
