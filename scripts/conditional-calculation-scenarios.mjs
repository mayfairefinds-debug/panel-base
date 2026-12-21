// Native scenarios on the existing library page and extracted package; no provider I/O.
import {mkdir,writeFile} from 'node:fs/promises';
export async function exerciseConditionalCalculations({command,evaluate,delay,width}){
 const check=async(expression,message)=>{if(!await evaluate(expression))throw Error('UC-05 native: '+message);};
 async function click(expression){
  const point=await evaluate(`(()=>{const n=${expression};if(!n||n.disabled)throw Error('Control unavailable');n.scrollIntoView({block:'center'});const r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if(width<600){await command('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await command('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  else for(const type of ['mousePressed','mouseReleased'])await command('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
  await delay(60);
 }
 async function fill(expression,value){
  await evaluate(`(${expression}).focus()`);
  for(const type of ['keyDown','keyUp'])await command('Input.dispatchKeyEvent',{type,key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2});
  for(const type of ['keyDown','keyUp'])await command('Input.dispatchKeyEvent',{type,key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});
  if(value)await command('Input.insertText',{text:value});
 }
 await evaluate(`(async()=>{const {createConditionalCalculation}=await import('./components/conditional-calculation.js');const {CONDITIONAL_CALCULATION_EXAMPLES}=await import('./presets/conditional-calculation-examples.js');window.calculationTestCreate=createConditionalCalculation;window.calculationTestExamples=CONDITIONAL_CALCULATION_EXAMPLES;window.calculationTestHost=document.createElement('section');calculationTestHost.style.cssText='max-width:700px;width:100%;padding:8px;box-sizing:border-box';document.body.prepend(calculationTestHost);})()`);
 if(width<600)await command('Emulation.setTouchEmulationEnabled',{enabled:true});
 const failures=[];
 try{
  for(const [index,name]of ['retail','manufacturing','education'].entries()){
   await evaluate(`(()=>{const example=calculationTestExamples[${index}];window.calculationTestView=calculationTestCreate(example.config,{values:example.values});calculationTestHost.append(calculationTestView);window.calculationTestInput=calculationTestView.querySelector('input[type=number]');})()`);
   try{
    await check('calculationTestView.snapshot().result===null','manual composition ran implicitly');
    await click('calculationTestView.querySelector("button[type=submit]")');
    await check(`calculationTestView.snapshot().result.outputs[0].value===${JSON.stringify(['60.00','280.000','86.0'][index])}`,name+' initial result');
    await fill('calculationTestInput',['20','100','70'][index]);await check('calculationTestView.snapshot().result===null','edited result remained current');
    await click("calculationTestView.querySelector('input[type=checkbox]').closest('label')");
    await check(`calculationTestView.snapshot().result.outputs[0].value===${JSON.stringify(['14.00','112.000','82.0'][index])}`,name+' automatic result');
    await check('calculationTestView.querySelector("input[type=number]")===calculationTestInput','control remounted');
    await evaluate('calculationTestView.scrollIntoView({block:"start"})');await delay(80);
    await mkdir(new URL('../.local/uc05/',import.meta.url),{recursive:true});
    const capture=await command('Page.captureScreenshot',{format:'png'});await writeFile(new URL(`../.local/uc05/${name}-${width}.png`,import.meta.url),Buffer.from(capture.data,'base64'));
    await fill('calculationTestInput','');await check('calculationTestView.snapshot().result.status==="unknown"','blank input became zero');
    await fill('calculationTestInput','1e3');await check('calculationTestView.snapshot().result.status==="invalid"','exponent coerced silently');
    await fill('calculationTestInput',['20','100','70'][index]);
    if(index===1)await fill('calculationTestView.querySelectorAll("input[type=number]")[1]','1');
    else{
     await evaluate(`calculationTestView.querySelector('select[aria-label="${index===0?'Source eligibility':'Practice complete'}"]').focus()`);
     for(const key of ['End','Enter'])for(const type of ['keyDown','keyUp'])await command('Input.dispatchKeyEvent',{type,key});
    }
    await check('calculationTestView.snapshot().result.status==="ineligible"',name+' eligibility reason/state lost');
    await check('document.documentElement.scrollWidth<=innerWidth+1','page overflow');
    console.log(`${width}px PASS UC-05 ${name}: native ${width<600?'touch':'pointer'}/keyboard Calculate, automatic mode, canonical result, unknown/invalid/ineligible and control retention`);
   }catch(error){failures.push(name+': '+error.message);}finally{await evaluate('calculationTestView.dispose();calculationTestView.remove();delete window.calculationTestView;delete window.calculationTestInput;');}
  }
  if(failures.length)throw Error(failures.join('\n'));
 }finally{
  await evaluate('calculationTestHost.remove();delete window.calculationTestHost;delete window.calculationTestCreate;delete window.calculationTestExamples;');
  if(width<600)await command('Emulation.setTouchEmulationEnabled',{enabled:false});
 }
}
