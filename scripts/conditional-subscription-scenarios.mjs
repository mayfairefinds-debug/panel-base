// Native consent/source/lifecycle scenarios through the existing package runner.
import {mkdir,writeFile} from 'node:fs/promises';
export async function exerciseConditionalSubscriptions({command,evaluate,delay,width}){
 const check=async(expression,message)=>{if(!await evaluate(expression))throw Error('UC-13 native: '+message);};
 async function click(expression,keyboard=false){
  if(keyboard){await evaluate(`(()=>{const n=${expression};if(!n||n.disabled)throw Error('Subscription control unavailable');n.scrollIntoView({block:'center'});n.focus();})()`);await command('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,modifiers:0,text:'\r',unmodifiedText:'\r'});await command('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,modifiers:0});}
  else{const point=await evaluate(`(()=>{const n=${expression};if(!n||n.disabled)throw Error('Subscription control unavailable');n.scrollIntoView({block:'center'});const r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);if(width<600){await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}else for(const type of ['mousePressed','mouseReleased'])await command('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});}await delay(80);
 }
 async function fill(value){await evaluate('subscriptionDemo.node.querySelector("input[type=number]").focus()');for(const type of ['keyDown','keyUp'])await command('Input.dispatchKeyEvent',{type,key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2});for(const type of ['keyDown','keyUp'])await command('Input.dispatchKeyEvent',{type,key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8,modifiers:0});if(value)await command('Input.insertText',{text:value});await delay(80);}
 await evaluate(`(async()=>{window.subscriptionImports={...await import('./extension-demos.js'),...await import('./presets/conditional-subscription-examples.js')};window.subscriptionHost=document.createElement('section');subscriptionHost.style.cssText='max-width:700px;width:100%;padding:8px;box-sizing:border-box';document.body.prepend(subscriptionHost);window.subscriptionButton=label=>[...subscriptionDemo.node.querySelectorAll('button')].find(n=>n.textContent===label);})()`);
 if(width<600)await command('Emulation.setTouchEmulationEnabled',{enabled:true});const failures=[];
 try{
  for(let i=0;i<3;i++){
   await evaluate(`window.subscriptionDemo=subscriptionImports.createConditionalSubscriptionDemo(subscriptionImports.CONDITIONAL_SUBSCRIPTION_EXAMPLES[${i}]);subscriptionHost.append(subscriptionDemo.node);`);
   try{
    await check('subscriptionButton("Subscribe").disabled&&subscriptionDemo.view.snapshot().subscriptions.length===0','Subscription mounted without consent');
    await click('subscriptionDemo.node.querySelector("input[type=checkbox]").closest("label")');await click('subscriptionButton("Subscribe")',width>=600);
    if(i===0)await fill('2');else if(i===2)await click('subscriptionButton("Publish current source")');
    await check(`subscriptionDemo.host.calls.length===1&&subscriptionDemo.view.snapshot().subscriptions[0].delivery.status===${JSON.stringify(['delivered','dispatched','failed'][i])}`,'Configured outcome/source event failed');
    await click('subscriptionButton("Repeat identical revision")');await check('subscriptionDemo.host.calls.length===1','Repeated revision duplicated request');
    if(i===0){await fill('');await check('subscriptionDemo.view.snapshot().subscriptions[0].condition.status==="unknown"','Blank became zero');await fill('1e3');await check('subscriptionDemo.view.snapshot().subscriptions[0].condition.status==="invalid"','Exponent silently coerced');await fill('2');await check('subscriptionDemo.host.calls.length===1','Unknown/invalid rearmed transition');}
    await click('subscriptionButton("Disable")');await click('subscriptionButton("Repeat identical revision")');await check('subscriptionDemo.host.calls.length===1','Disabled subscription dispatched');await click('subscriptionButton("Enable")');await check('subscriptionDemo.host.calls.length===1','Enable reset revision deduplication');
    await check('document.documentElement.scrollWidth<=innerWidth+1','Horizontal overflow');await mkdir(new URL('../.local/uc13/',import.meta.url),{recursive:true});const capture=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/uc13/domain-${i}-${width}.png`,import.meta.url),Buffer.from(capture.data,'base64'));
    await click('subscriptionButton("Unsubscribe")');await click('subscriptionButton("Publish current source")');await check('subscriptionDemo.view.snapshot().subscriptions.length===0&&subscriptionDemo.host.calls.length===1','Unsubscribe retained dispatch');
    console.log(`${width}px PASS UC-13 domain ${i}: native ${width<600?'touch':'keyboard/pointer'} consent, source events, revision dedupe, delivery status, disable/enable/unsubscribe`);
   }catch(error){failures.push(`domain ${i}: ${error.message}`);}finally{await evaluate('subscriptionDemo.dispose();subscriptionHost.replaceChildren();');}
  }
  if(failures.length)throw Error(failures.join('\n'));
 }finally{await evaluate('subscriptionHost.remove();for(const key of ["subscriptionImports","subscriptionHost","subscriptionButton","subscriptionDemo"])delete window[key];');if(width<600)await command('Emulation.setTouchEmulationEnabled',{enabled:false});}
}
