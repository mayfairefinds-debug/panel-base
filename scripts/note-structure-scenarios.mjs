/** Optional CDP scenarios. Use an isolated browser profile and synthetic content. */
export async function exerciseNotePointers({command,evaluate,delay}) {
try {
  await evaluate('window.notePointerSetup()'); await delay(150);
  async function dragArea(modifiers) {
    const p = await evaluate('window.notePointerArea()');
    await command('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x,y:p.y,modifiers});
    await command('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1,modifiers});
    for(let step=1;step<=5;step++) await command('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x+(p.endX-p.x)*step/5,y:p.y+(p.endY-p.y)*step/5,button:'left',buttons:1,modifiers});
    await command('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.endX,y:p.endY,button:'left',clickCount:1,modifiers});
  }
  await dragArea(0); if(await evaluate('window.notePointerBox()')!==1) throw Error('Pointer box missing');
  await evaluate('window.notePointerSetup()'); await delay(200); await dragArea(2); await delay(100); if((await evaluate('window.notePointerState()')).cuts!==1) throw Error('Ctrl pointer cut missing '+JSON.stringify(await evaluate('({state:window.notePointerState(),feedback:[...document.querySelectorAll("[data-note-view]>output")].map(n=>n.textContent)})')));
  const p=await evaluate('window.notePointerConnection()');
  await command('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x,y:p.y});
  await command('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});
  const target=await evaluate('window.notePointerDestination()'); await delay(100);
  await command('Input.dispatchMouseEvent',{type:'mouseMoved',...target,button:'left',buttons:1});
  await command('Input.dispatchMouseEvent',{type:'mouseReleased',...target,button:'left',clickCount:1});
  if((await evaluate('window.notePointerState()')).links!==1) throw Error('Drawn link missing');
  await evaluate('document.documentElement.dataset.notePointerDone="pass"');
} catch(error) { await evaluate(`document.documentElement.dataset.notePointerDone="fail";document.documentElement.dataset.notePointerError=${JSON.stringify(error.message)}`); }
}

export async function exerciseNoteBoardApp({command,evaluate,delay,base}) {
await evaluate('if(document.documentElement) document.documentElement.dataset.notesReady="leaving"');
await command('Page.navigate',{url:base+'/notes.html'}); await command('Page.bringToFront');
for(let attempt=0;attempt<100;attempt++){if(await evaluate('document.documentElement?.dataset.notesReady === "true"'))break;await delay(50);}
if(!await evaluate('document.documentElement?.dataset.notesReady === "true"'))throw Error('Notes app did not start');
for(const text of ['One shared thought','A connected thought']) {
  await evaluate('document.querySelector("[data-note-widget] textarea").focus()');
  await command('Input.insertText',{text});
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent==="Keep typed original").click()');
}
await evaluate('document.querySelector("#show-note-board").click()');
for(let attempt=0;attempt<100;attempt++){if(await evaluate('document.querySelector("[data-note-board]").hidden===false'))break;await delay(50);}
await delay(200);
if(await evaluate('document.querySelectorAll("[data-note-board] base-panel").length')<2)throw Error('App board missing captures');
if(!await evaluate('document.documentElement.scrollWidth <= innerWidth+1'))throw Error('Notes board page overflows');
await delay(500);
await evaluate('if(document.documentElement) document.documentElement.dataset.notesReady="leaving"');
await command('Page.navigate',{url:base+'/notes.html'});
for(let attempt=0;attempt<100;attempt++){if(await evaluate('document.documentElement?.dataset.notesReady === "true"'))break;await delay(50);}
if(await evaluate('document.querySelector("[data-note-board]").notebook.snapshot.entries.length')<2)throw Error('App lost notes after reload');

}
