import {element} from '../atoms/ui.js';
import {button,field,input} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';
import {banner} from '../atoms/overlays.js';
export function createRecoveryView({auth,code=null,onClose=()=>{}}){
 let epoch=0,controller=new AbortController(),busy=false;
 const email=input({type:'email',required:true,autocomplete:'email','aria-label':'Recovery email'}),password=input({type:'password',required:true,autocomplete:'new-password',maxLength:4096,'aria-label':'New password'}),confirm=input({type:'password',required:true,autocomplete:'new-password',maxLength:4096,'aria-label':'Confirm new password'});
 const status=element('div',{'aria-live':'polite'}),submit=button(code?'Save new password':'Send recovery email',{type:'submit',variant:'primary'}),close=button('Back to sign in',{onClick:()=>{dispose();onClose();}});
 const form=element('form',{'aria-label':code?'Reset password':'Recover account'},[...(code?[field('New password',password),field('Confirm new password',confirm)]:[field('Email',email)]),stack([submit,close],{direction:'row'})]);
 const root=stack([element('p',{},code?'Choose a new password. Changing it signs your account out on other devices.':'Request a recovery link, then open it in this browser.'),form,status]);
 form.addEventListener('submit',async event=>{event.preventDefault();if(busy)return;confirm.setCustomValidity(code&&password.value!==confirm.value?'Passwords must match.':'');if(!form.reportValidity())return;
  const own=epoch;busy=true;submit.disabled=true;status.replaceChildren(element('p',{role:'status'},code?'Changing password…':'Sending recovery email…'));
  const value=password.value;password.value=confirm.value='';
  try{const data=code?await auth.completeRecovery({code,password:value,signal:controller.signal}):await auth.requestRecovery({email:email.value,signal:controller.signal});if(own!==epoch)return;
   if(code){form.hidden=true;status.replaceChildren(element('p',{role:'status'},data.sessionsRevoked?'Password changed. Sign in with your new password.':'Password changed, but session revocation could not be fully confirmed. Sign out on your other devices.'),button('Go to sign in',{onClick:()=>{dispose();onClose();}}));}
   else status.replaceChildren(element('p',{role:'status'},data.message));
  }catch(error){if(own===epoch)status.replaceChildren(banner(error.message,{tone:'warning'}));}finally{if(own===epoch){busy=false;submit.disabled=false;}}
 });
 confirm.addEventListener('input',()=>confirm.setCustomValidity(''));
 function dispose(){epoch++;controller.abort();email.value=password.value=confirm.value='';busy=false;}
 root.dispose=dispose;return root;
}
