import {element} from '../atoms/ui.js';
import {button,input,field} from '../atoms/inputs.js';

/** Independent inert-text transcript. Host/session own inference and all durable writes. */
export function createChatView({session,onError=()=>{}}) {
  const lifetime=new AbortController();let disposed=false,dirty=false;
  const transcript=element('div',{className:'aic-transcript',role:'log','aria-label':'Conversation',tabIndex:0});
  const editor=input({type:'textarea',rows:3,maxLength:4000,'aria-label':'Message',placeholder:'Talk about an idea, a project, or your day…'});
  const status=element('output',{role:'status'});
  const attempt=fn=>async()=>{try{await fn();}catch(e){if(!disposed){status.textContent=e.message;onError(e);}}};
  const send=button('Send',{onClick:attempt(()=>{dirty=false;return session.send(editor.value);})});
  const cancel=button('Cancel',{disabled:true,onClick:()=>session.cancel()});
  const root=element('section',{className:'aic-chat'},[transcript,field('Message · Enter sends; Shift+Enter adds a line',editor),element('div',{className:'aic-actions'},[send,cancel,status])]);
  editor.addEventListener('keydown',event=>{if(event.key==='Enter' && !event.shiftKey && !event.isComposing){event.preventDefault();if(!send.disabled)send.click();}},{signal:lifetime.signal});
  // Persist every edit; serialized writes prevent older drafts replacing newer ones.
  editor.addEventListener('input',()=>{dirty=true;session.setDraft(editor.value).catch(e=>{status.textContent=e.message;});},{signal:lifetime.signal});
  function render(state,busy) {
    if(disposed)return;
    const atEnd=transcript.scrollHeight-transcript.scrollTop-transcript.clientHeight<70;
    transcript.replaceChildren(...state.experience.slice(-80).map(turn=>element('p',{'data-role':turn.role},[element('strong',{},turn.role==='user'?'> You: ':'AI: '),turn.text])));
    if(!state.experience.length)transcript.append(element('p',{},'Import a GGUF model in Model & settings, then start a conversation. Everything stays on this device.'));
    if(atEnd)transcript.scrollTop=transcript.scrollHeight;
    if(!dirty)editor.value=state.draft;
    send.disabled=busy;editor.disabled=busy;cancel.disabled=!busy;status.textContent=busy?'Thinking / reflecting locally…':'Ready';
    root.setAttribute('aria-busy',String(busy));
  }
  return {node:root,render,dispose(){disposed=true;lifetime.abort();session.cancel();}};
}
