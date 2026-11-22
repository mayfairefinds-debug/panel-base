/** Native implementation of the documented Realtime v1 private Broadcast protocol. */
export function createInventoryEvents({url,publishableKey,WebSocket:Socket=globalThis.WebSocket,onChange=()=>{},onStatus=()=>{},schedule=setTimeout,cancel=clearTimeout}={}){
 const endpoint=new URL(url);if(endpoint.protocol!=='https:')throw new TypeError('HTTPS inventory origin required');
 let socket,scope,heartbeat,retry,watchdog,disposed=false,generation=0,ref=0,joined=false,delay=1000,joinedBefore=false;
 const stop=()=>{generation++;cancel(retry);cancel(watchdog);clearInterval(heartbeat);socket?.close();socket=null;joined=false;};
 function open(){if(!scope||disposed)return;const own=generation;let sid;try{sid=JSON.parse(atob(scope.accessToken.split('.')[1].replaceAll('-','+').replaceAll('_','/'))).session_id;}catch{onStatus('unavailable');return;}
 if(!/^[a-f0-9-]{36}$/i.test(sid||''))return onStatus('unavailable');
 const topic=`realtime:inventory:${scope.workspaceId}:${sid}`,target=new URL('/realtime/v1/websocket',endpoint);target.protocol='wss:';target.searchParams.set('apikey',publishableKey);target.searchParams.set('vsn','1.0.0');
 const ws=new Socket(target.href);socket=ws;const send=(event,payload,channel=topic)=>{if(ws.readyState===1)ws.send(JSON.stringify({topic:channel,event,payload,ref:String(++ref)}));};
 ws.addEventListener('open',()=>{if(own!==generation)return;send('phx_join',{config:{private:true,broadcast:{ack:false,self:false},presence:{enabled:false}},access_token:scope.accessToken});watchdog=schedule(()=>ws.close(),10000);heartbeat=setInterval(()=>send('heartbeat',{},'phoenix'),25000);});
 ws.addEventListener('message',event=>{if(own!==generation||socket!==ws||typeof event.data!=='string'||event.data.length>10000)return;let data;try{data=JSON.parse(event.data);}catch{return;}
 if(data.topic!==topic)return;
 if(data.event==='phx_reply'&&data.payload?.status==='ok'&&!joined){joined=true;delay=1000;cancel(watchdog);onStatus('connected');if(joinedBefore)onChange({type:'reconnected'});joinedBefore=true;}
 if(data.event==='phx_reply'&&data.payload?.status==='error'){onStatus('unavailable');ws.close();}
 if(data.event==='broadcast'&&data.payload?.event==='change'){
  const value=data.payload.payload;if(value&&/^[a-f0-9-]{36}$/i.test(value.id||'')&&Number.isSafeInteger(value.version)&&['INSERT','UPDATE','DELETE'].includes(value.operation))onChange({id:value.id,version:value.version,operation:value.operation});
 }
 });
 ws.addEventListener('close',()=>{if(own!==generation)return;clearInterval(heartbeat);cancel(watchdog);joined=false;onStatus('disconnected');retry=schedule(open,delay);delay=Math.min(60000,delay*2);});
 ws.addEventListener('error',()=>ws.close());
 }
 return {connect(value){stop();scope={...value};joinedBefore=false;delay=1000;open();},renew(accessToken){if(!scope)return;try{const sid=JSON.parse(atob(accessToken.split('.')[1].replaceAll('-','+').replaceAll('_','/'))).session_id;if(!/^[a-f0-9-]{36}$/i.test(sid))throw Error('Invalid session');scope.accessToken=accessToken;if(socket?.readyState===1)socket.send(JSON.stringify({topic:`realtime:inventory:${scope.workspaceId}:${sid}`,event:'access_token',payload:{access_token:accessToken},ref:String(++ref)}));}catch{stop();onStatus('unavailable');}},disconnect(){stop();scope=null;},dispose(){disposed=true;stop();scope=null;}};
}
