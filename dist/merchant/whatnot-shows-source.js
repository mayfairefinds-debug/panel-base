/** Read-only remote shows, separate from personal show plans and their save revisions. */
export function createWhatnotShowsSource({client,onChange=()=>{}}){
 let scope,controller,generation=0,disposed=false;
 const initial=()=>({phase:'disconnected',status:'scheduled',shows:[],nextCursor:null,error:'',checkedAt:null});let state=initial();
 const publish=patch=>{state={...state,...patch};onChange(state);};
 function disconnect(){generation++;controller?.abort();scope=null;state=initial();onChange(state);}
 async function load({status=state.status,append=false}={}){
  if(!scope||disposed||state.phase==='loading')return;
  if(!['scheduled','live','stopped','ended','cancelled'].includes(status))throw Error('Unknown show status');
  if(append&&(!state.nextCursor||status!==state.status))return;
  const actor=++generation,ownScope={...scope},cursor=append?state.nextCursor:null;
  controller?.abort();controller=new AbortController();const signal=controller.signal;
  publish({phase:'loading',status,error:'',...(append?{}:{shows:[],nextCursor:null,checkedAt:null})});
  try{
   const data=await client.call('/connectors/whatnot',{...ownScope,signal,method:'POST',body:{operation:'shows',input:{status,cursor}}});
   if(actor!==generation||disposed)return;
   if(!Array.isArray(data.shows)||data.shows.length>20||(data.nextCursor!==null&&typeof data.nextCursor!=='string')||(data.nextCursor&&data.nextCursor===cursor))throw Error('Invalid Whatnot show page');
   const byId=new Map((append?state.shows:[]).map(show=>[show.id,show]));for(const show of data.shows)byId.set(show.id,show);
   publish({phase:'ready',shows:[...byId.values()],nextCursor:data.nextCursor,error:'',checkedAt:new Date().toISOString()});
  }catch(error){if(actor===generation&&!disposed)publish({phase:'error',error:error.message,...([401,403,409].includes(error.status)?{shows:[],nextCursor:null,checkedAt:null}:{})});}
 }
 return Object.freeze({get state(){return state;},connect(value){disconnect();scope={...value};publish({phase:'idle'});},load,disconnect,dispose(){disconnect();disposed=true;}});
}
