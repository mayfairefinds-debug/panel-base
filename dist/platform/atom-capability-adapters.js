// Explicit adapters for real PanelBase instances. These never scan the DOM.
// The application selects instances, principals and permitted write operations.
const emptySchema={type:'object',properties:{},additionalProperties:false};
const valueSchema={type:'object',properties:{value:{}},required:['value'],additionalProperties:false};
const stateSchema={type:'object',properties:{value:{},disabled:{type:'boolean'}},required:['value','disabled'],additionalProperties:false};
const panelStateSchema={type:'object',properties:{title:{type:'string'},open:{type:'boolean'},edge:{type:['string','null']},hidden:{type:'boolean'}},required:['title','open','edge','hidden']};
const op=(id,title,effect,inputSchema=emptySchema,outputSchema=stateSchema)=>({
 id,title,description:title+' for this explicitly registered atom instance',effect,inputSchema,outputSchema
});
const keys=(data,...allowed)=>data&&typeof data==='object'&&!Array.isArray(data)&&
  Object.keys(data).every(key=>allowed.includes(key));
const isEmpty=data=>keys(data)&&Object.keys(data).length===0;
const isValue=value=>(typeof value==='string'&&value.length<=10000)||typeof value==='boolean'||(typeof value==='number'&&Number.isFinite(value));

function fieldState(control) {
 return {value:control.type==='checkbox'?Boolean(control.checked):String(control.value??''),disabled:Boolean(control.disabled)};
}
export function registerNativeField(registry,{id,control}) {
 const tag=String(control?.tagName??'').toUpperCase(),type=String(control?.type??'').toLowerCase();
 if(!(['INPUT','TEXTAREA','SELECT'].includes(tag)) ||
   (tag==='INPUT'&&!['text','search','email','url','tel','number','checkbox','date','time','color','range'].includes(type)) ||
   (tag==='SELECT'&&control.multiple))throw new TypeError('Only supported, non-sensitive, single-value native fields may be registered');
 return registry.register({
  id,kind:'native_field',
  operations:[op('read_state','Read field state','read'),op('set_value','Set field value','write',valueSchema)],
  handlers:{
   read_state:{validateInput:isEmpty,execute:()=>fieldState(control),validateOutput:data=>keys(data,'value','disabled')&&typeof data.disabled==='boolean'&&isValue(data.value)},
   set_value:{
    validateInput:data=>keys(data,'value')&&Object.keys(data).length===1&&
      (type==='checkbox'?typeof data.value==='boolean':typeof data.value==='string'&&data.value.length<=10000),
    execute:data=>{
      if(control.disabled||control.readOnly)throw new Error('Field cannot be edited');
      const old=type==='checkbox'?control.checked:control.value;
      if(type==='checkbox')control.checked=data.value;else control.value=data.value;
      if(typeof control.checkValidity==='function'&&!control.checkValidity()){
        if(type==='checkbox')control.checked=old;else control.value=old;
        throw new Error('Field failed native validity checks');
      }
      // Follow the same native event path as a human change. The application
      // retains validation, business ownership and persistence responsibilities.
      control.dispatchEvent(new Event('input',{bubbles:true}));
      control.dispatchEvent(new Event('change',{bubbles:true}));
      return fieldState(control);
    },
    validateOutput:data=>keys(data,'value','disabled')&&typeof data.disabled==='boolean'&&isValue(data.value)
   }
  }
 });
}
// Data/display atoms use their owning app's actual source and update callbacks;
// this avoids writing decorative text while leaving source state unchanged.
export function registerDisplayValue(registry,{id,read,update}){
 if(typeof read!=='function'||typeof update!=='function')throw new TypeError('A source reader and writer are required');
 const get=()=>({value:read()});
 return registry.register({
  id,kind:'display_value',
  operations:[op('read_state','Read display source','read',emptySchema,valueSchema),
    op('set_value','Update display source','write',valueSchema,valueSchema)],
  handlers:{
   read_state:{validateInput:isEmpty,execute:get,validateOutput:data=>keys(data,'value')&&isValue(data.value)},
   set_value:{validateInput:data=>keys(data,'value')&&Object.keys(data).length===1&&isValue(data.value),
    execute:async data=>{await update(data.value);return get();},
    validateOutput:data=>keys(data,'value')&&isValue(data.value)}
  }
 });
}
export function registerPanelInstance(registry,{id,panel}){
 if(!panel||['getAttribute','hasAttribute','restore','close','dock'].some(key=>typeof panel[key]!=='function'))
  throw new TypeError('Expected a live BasePanel-compatible instance');
 const state=()=>({title:panel.getAttribute('title')??'',open:!panel.hidden&&(!panel.hasAttribute('edge')||panel.hasAttribute('open')),
  edge:panel.getAttribute('edge'),hidden:Boolean(panel.hidden)});
 const validState=data=>keys(data,'title','open','edge','hidden')&&
   typeof data.title==='string'&&typeof data.open==='boolean'&&
   (data.edge===null||typeof data.edge==='string')&&typeof data.hidden==='boolean';
 return registry.register({
  id,kind:'panel',
  operations:[op('read_state','Read panel state','read',emptySchema,panelStateSchema),
    op('open','Restore panel','write',emptySchema,panelStateSchema),
    op('close','Close panel','write',emptySchema,panelStateSchema),
    op('dock','Dock panel to an allowed edge','write',
      {type:'object',properties:{edge:{type:'string',enum:['left','right','top','bottom','floating']}},required:['edge'],additionalProperties:false},
      panelStateSchema)],
  handlers:{
   read_state:{validateInput:isEmpty,execute:state,validateOutput:validState},
   open:{validateInput:isEmpty,execute:()=>{panel.restore();return state();},validateOutput:validState},
   close:{validateInput:isEmpty,execute:()=>{panel.close();return state();},validateOutput:validState},
   dock:{validateInput:data=>keys(data,'edge')&&Object.keys(data).length===1&&['left','right','top','bottom','floating'].includes(data.edge),
    execute:data=>{panel.dock(data.edge);return state();},validateOutput:validState}
  }
 });
}
