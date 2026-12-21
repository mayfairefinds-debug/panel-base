import test from 'node:test';
import assert from 'node:assert/strict';
import { imageInspection } from '../dist/core/image-inspection.js';
import { recordDetails } from '../dist/core/record-details.js';
import { validateManifest } from '../dist/embed/manifest.js';
import { RECORD_EXAMPLES } from '../dist/presets/record-examples.js';
import { EXTENSIONS } from '../dist/extensions.js';
test('inspection supports both views with copied stable source identity and explicit selection',()=>{
  for(const example of RECORD_EXAMPLES){
    const source=structuredClone(example.inspection),result=imageInspection(source);
    assert.equal(result.view,'compare');assert.equal(result.images.length,2);assert.equal(result.selectedIds[1],source.images[1].id);
    assert.deepEqual(imageInspection(result),result);source.images[0].label='Changed';assert.notEqual(result.images[0].label,'Changed');
    assert(Object.isFrozen(result));assert(Object.isFrozen(result.images[0]));assert(Object.isFrozen(result.selectedIds));
    assert.equal(imageInspection({...example.inspection,view:'single',selectedIds:[example.inspection.images[1].id]}).selectedIds[0],example.inspection.images[1].id);
  }
});
test('empty and unavailable image references do not substitute another source',()=>{
  assert.deepEqual(imageInspection(),{images:[],view:'single',selectedIds:[null,null]});
  const config=imageInspection({images:[{id:'missing',label:'Original unavailable',url:null}]});
  assert.equal(config.images[0].url,null);assert.equal(config.images[0].alt,'Original unavailable');assert.deepEqual(config.selectedIds,['missing','missing']);
});
test('only bounded public HTTPS references and known IDs enter the inspector',()=>{
  const image=RECORD_EXAMPLES[0].inspection.images[0];
  for(const url of ['http://127.0.0.1/image.png','/image.png','javascript:alert(1)','data:image/png;base64,AA','blob:https://fixture.invalid/id','https://user:password@fixture.invalid/image.png'])assert.throws(()=>imageInspection({images:[{...image,url}]}));
  for(const patch of [{view:'automatic'},{images:Array(25).fill(image)},{images:[image,image]},{images:[{...image,id:''}]},{images:[{...image,html:'<script>'}]},{images:[image],selectedIds:['unknown']},{images:[{...image,label:'x'.repeat(201)}]}])assert.throws(()=>imageInspection(patch));
});
test('existing record/addon roundtrip carries optional images without changing old configurations',()=>{
  for(const example of RECORD_EXAMPLES){
    const record={...example.record,inspection:example.inspection};assert.deepEqual(recordDetails(record).inspection,imageInspection(example.inspection));
    const config=validateManifest({version:1,features:[{id:'view',type:'flyout',catalogId:'workspace-panels-3',title:'Sample',text:'Sample',placement:'right',record}]});assert.deepEqual(validateManifest(JSON.stringify(config)),config);
  }
  assert(!('inspection' in recordDetails(RECORD_EXAMPLES[0].record)));
  assert.equal(EXTENSIONS.filter(entry=>entry.id==='image-inspector').length,1);
});
