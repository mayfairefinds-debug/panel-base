// Deterministic browser fixtures ONLY: never substitutes for real local-model or phone acceptance.
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const origin=process.env.BASE_URL||'http://127.0.0.1:4189';
const profile=await mkdtemp(join(tmpdir(),'aic-browser-'));
const chrome=spawn('google-chrome',['--headless','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:['ignore','ignore','pipe']});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let socket,sequence=0;const pending=new Map(),errors=[];
function command(method,params={}){return new Promise((resolve,reject)=>{const id=++sequence;const timer=setTimeout(()=>reject(Error('Timeout: '+method)),20000);pending.set(id,{resolve:v=>{clearTimeout(timer);resolve(v);},reject});socket.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const r=await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
async function waitFor(expr){for(let i=0;i<100;i++){if(await evaluate(expr))return;await delay(100);}throw Error('Not ready: '+expr+' '+errors.join('; '));}
async function check(expr,label){if(!await evaluate(expr))throw Error(label);console.log('PASS '+label);}
try{
 let port;for(let i=0;i<100;i++){try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break;}catch{await delay(100);}}
 if(!port)throw Error('Chrome unavailable');
 const target=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();socket=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
 socket.onmessage=event=>{const message=JSON.parse(event.data);if(message.id){const task=pending.get(message.id);pending.delete(message.id);message.error?task?.reject(Error(message.error.message)):task?.resolve(message.result);}else if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.text);};
 await command('Runtime.enable');await command('Page.enable');
 await command('Page.addScriptToEvaluateOnNewDocument',{source:`
 window.fixture={state:JSON.parse(sessionStorage.getItem('aic-fixture')||'null'),mode:'ready',models:[],selected:'',cancelled:false};
 window.PanelAI={cancel(){fixture.cancelled=true;},request(raw){
 const {id,op,payload:p}=JSON.parse(raw);const respond=(ok,value)=>window.aicReply(id,ok,value);
 setTimeout(()=>{try{
 if(op==='load')respond(true,fixture.state);
 else if(op==='save'){if((fixture.state?.revision??0)!==p.expected)throw Error('Conflict');fixture.state=p.state;sessionStorage.setItem('aic-fixture',JSON.stringify(p.state));respond(true,true);}
 else if(op==='models')respond(true,{models:fixture.models,selected:fixture.selected});
 else if(op==='infer'){fixture.cancelled=false;setTimeout(()=>respond(fixture.mode!=='error',fixture.mode==='error'?'Fixture inference failed':{text:p.messages[0].content.startsWith('Reflect')?JSON.stringify({understanding:'Guess: fixture enjoys ideas',self:'Guess: ask questions'}):'Labelled deterministic fixture response: <script>inert</script>'}),200);}
 else if(op==='selectModel'){fixture.selected=p.id;respond(true,true);}
 else if(op==='backup'){fixture.backup=p.state;respond(true,true);}
 else if(op==='restore')respond(true,fixture.backup);
 else throw Error('Unsupported fixture operation');
 }catch(e){respond(false,e.message);}},0);}};
 `});
 for(const width of [1440,390]){
   await command('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width===390});
   await command('Page.navigate',{url:origin+'/ai-chat.html'});await waitFor('document.querySelector(".aic-chat")');await evaluate('sessionStorage.removeItem("aic-fixture")');await command('Page.reload');await waitFor('document.querySelector(".aic-chat")');
   await check('document.querySelectorAll("base-panel").length===6','ordinary existing panels at '+width);
   await evaluate('document.querySelector("[aria-label=Message]").focus()');
   await command('Input.insertText',{text:'Hello fixture'});await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
   await waitFor('fixture.state?.reflections.length===1');
   await check('fixture.state.experience.length===2 && document.querySelector(".aic-transcript").textContent.includes("<script>inert</script>") && !document.querySelector(".aic-transcript script")','native Enter, inert reply and automatic learning '+width);
   await evaluate('fixture.mode="error";document.querySelector("[aria-label=Message]").value="keep input";[...document.querySelectorAll(".aic-chat button")].find(b=>b.textContent==="Send").click()');
   await waitFor('document.querySelector(".aic-chat output").textContent.includes("failed")');
   await check('document.querySelector("[aria-label=Message]").value==="keep input" && fixture.state.experience.length===3','failure preserves input and committed experience '+width);
   await evaluate('fixture.mode="ready";[...document.querySelectorAll(".aic-chat button")].find(b=>b.textContent==="Send").click();[...document.querySelectorAll(".aic-chat button")].find(b=>b.textContent==="Cancel").click()');
   await waitFor('document.querySelector(".aic-chat output").textContent.toLowerCase().includes("cancelled")');
   await check('fixture.state.experience.filter(t=>t.role==="assistant").length===1','cancel fences fixture late reply '+width);
   await evaluate('[...document.querySelectorAll("nav button")].find(b=>b.textContent==="Understanding & self").click()');await waitFor('document.querySelector("[data-note-view]")');
   await check('document.querySelectorAll("[data-note-view]").length===2','existing Notes editors reused '+width);
   await evaluate('document.querySelector("[data-note-view] textarea").value="Owner: prefer concise answers";document.querySelector("[data-note-view] textarea").dispatchEvent(new Event("input",{bubbles:true}));');
   await evaluate('[...document.querySelectorAll("nav button")].find(b=>b.textContent==="Chat").click();[...document.querySelectorAll("nav button")].find(b=>b.textContent==="Understanding & self").click()');
   await check('document.querySelector("[data-note-view] textarea").value==="Owner: prefer concise answers"','navigation preserves Notes editing draft '+width);
   await evaluate('[...document.querySelector("[data-note-view]").querySelectorAll("button")].find(b=>b.textContent==="Apply text").click();[...document.querySelectorAll("#aic-memory button")].find(b=>b.textContent==="Save memory").click()');
   await waitFor('fixture.state.notes.entries[0].revisions.some(r=>r.origin==="manual")');
   await evaluate('[...document.querySelectorAll("nav button")].find(b=>b.textContent==="Chat").click()');
   await check('document.querySelector(".aic-chat").isConnected && !document.querySelector("#aic-chat").hidden','panel navigation retains chat node '+width);
   await command('Page.reload');await waitFor('document.querySelector(".aic-chat")');
   await check('document.querySelector(".aic-transcript").textContent.includes("Labelled deterministic") && fixture.state.notes.entries[0].revisions.some(r=>r.text==="Owner: prefer concise answers")','fixture persistence reload retains experience and correction '+width);
   await mkdir(new URL('../.local/aic/',import.meta.url),{recursive:true});
   const frame=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL('../.local/aic/chat-'+width+'.png',import.meta.url),Buffer.from(frame.data,'base64'));
 }
 if(errors.length)throw Error(errors.join('; '));console.log('AIC deterministic browser scenarios passed. Real inference/device acceptance remains separate.');
}finally{socket?.close();chrome.kill();await delay(200);await rm(profile,{recursive:true,force:true});}
