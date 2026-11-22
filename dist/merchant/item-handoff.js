/** An opaque session ticket, never a serialized inventory object or authorization claim. */
export function createItemHandoff(){
 let scope=null,active=null;const mime='application/x-base-item';
 return Object.freeze({mime,connect(value){scope=`${value.userId}:${value.workspaceId}`;active=null;},clear(){scope=null;active=null;},start(event,id){if(!scope||!id)return;active={ticket:crypto.randomUUID(),id,scope};event.dataTransfer.setData(mime,active.ticket);event.dataTransfer.effectAllowed='copy';},resolve(event){return scope&&active?.scope===scope&&event.dataTransfer.getData(mime)===active.ticket?active.id:null;},end(){active=null;}});
}
