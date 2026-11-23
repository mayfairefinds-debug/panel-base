import test from 'node:test';
import assert from 'node:assert/strict';
import {createStudioBridge} from '../server/merchant/studio-bridge.mjs';
import {createServer} from 'node:http';
test('local bridge publishes redacted presentation and rejects foreign origins',async()=>{
 const handle=createStudioBridge();
 const server=createServer((req,res)=>{if(!handle(req,res,new URL(req.url,'http://localhost').pathname))res.writeHead(404).end();});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const port=server.address().port,base=`http://127.0.0.1:${port}`;
  const bad=await fetch(base+'/merchant/studio-live',{method:'POST',headers:{Origin:'https://elsewhere.example','Content-Type':'application/json'},body:'{}'});
  assert.equal(bad.status,403);
  const write=await fetch(base+'/merchant/studio-live',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({overlay:{title:'Mystery #001',stage:5,stageLabel:'Test',test:{reading:'No attraction',secret:'not displayed'},evidence:{tested:1},poll:{votesHidden:true}}})});
  assert.equal(write.status,200);
  const read=await(await fetch(base+'/merchant/studio-live')).json();
  assert.equal(read.overlay.test.reading,'No attraction');
  assert.equal(read.overlay.test.secret,undefined);
  assert.equal(read.overlay.evidence.tested,1);
 }finally{await new Promise(r=>server.close(r));}
});
