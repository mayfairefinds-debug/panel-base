// Only the trusted Android host supplies this bridge. Browser fixtures inject their own adapters.
export function androidHost(native=globalThis.PanelAI) {
  if(!native)throw Error('Local inference requires the Android app. No online fallback is configured.');
  let sequence=0, disposed=false;
  const pending=new Map();
  globalThis.aicReply=(id,ok,value)=>{
    const task=pending.get(id);if(!task)return;pending.delete(id);
    ok?task.resolve(value):task.reject(Error(String(value)));
  };
  function request(op,payload={}) {
    if(disposed)return Promise.reject(Error('Host disposed'));
    return new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});try{native.request(JSON.stringify({id,op,payload}));}catch(e){pending.delete(id);reject(e);}});
  }
  return {
    load:()=>request('load'),save:(state,expected)=>request('save',{state,expected}),
    models:()=>request('models'),importModel:()=>request('importModel'),selectModel:id=>request('selectModel',{id}),
    backup:state=>request('backup',{state}),restore:()=>request('restore'),
    async infer(messages,{signal,...settings}) {
      const cancel=()=>native.cancel(); signal?.addEventListener('abort',cancel,{once:true});
      try{if(signal?.aborted)throw Error('Cancelled');return await request('infer',{messages,settings});}
      finally{signal?.removeEventListener('abort',cancel);}
    },
    dispose(){disposed=true;native.cancel();for(const task of pending.values())task.reject(Error('Host disposed'));pending.clear();delete globalThis.aicReply;}
  };
}
