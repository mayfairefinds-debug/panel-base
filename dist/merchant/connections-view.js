import {element} from '../atoms/ui.js';
import {button,field,input,select} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';
import {banner} from '../atoms/overlays.js';
import {connectorCatalog} from './connector-catalog.js';
import {createMarketplaceRulesView} from './marketplace-rules-view.js';
import {createWhatnotDefaultsView} from './whatnot-defaults-view.js';
export function createConnectionsView({client,onChanged=()=>{}}){
 let scope,controller,generation=0,busy=false,connections=[],canManage=false,oauthEnabled=false,clearSecrets=()=>{};
 const body=stack([]),status=element('div',{'aria-live':'polite'}),list=element('div');
 const rules=createMarketplaceRulesView({client});
 const whatnotDefaults=createWhatnotDefaultsView({client});
 const provider=select(connectorCatalog.map(c=>({value:c.id,label:c.label})),{value:'shopify',label:'Connector provider',onChange:()=>{clearSecrets();renderForm();}});
 const root=stack([element('p',{},'Connect the services used by this business workspace. Owners and admins manage connections; authorized members use them.'),field('Connector provider',provider),body,status,button('Refresh connections',{onClick:()=>{if(!busy)refresh();}}),list,rules,whatnotDefaults]);
 async function mutate(payload){if(!scope||busy)return;busy=true;const current=generation,ownScope={...scope};clearSecrets();setDisabled(true);status.replaceChildren(element('p',{role:'status'},payload.action==='save'?'Verifying connection…':'Disconnecting…'));
  try{const result=await client.call(payload.action==='authorize'?'/connections/shopify/authorize':'/connections',{...ownScope,method:'POST',body:payload,signal:controller.signal});if(current===generation){if(payload.action==='authorize'){const url=new URL(result.authorizationUrl);if(url.protocol!=='https:'||url.hostname!==payload.domain||url.pathname!=='/admin/oauth/authorize')throw Error('Invalid Shopify authorization address.');status.replaceChildren(element('a',{href:url.href,target:'_blank',rel:'noopener noreferrer','data-ui':'button'},'Continue to Shopify'),element('p',{},'Shopify opens in another tab so your current item stays here. Return and refresh connections when finished.'));}else{onChanged();await refresh();}}}
  catch(error){if(current===generation)status.replaceChildren(banner(error.message,{tone:'danger'}));}
  finally{for(const key of ['access_token','client_id','client_secret'])delete payload[key];if(current===generation){busy=false;setDisabled(false);}}
 }
 function setDisabled(value){provider.disabled=value||!canManage;body.querySelectorAll('button,input,select').forEach(node=>node.disabled=value);list.querySelectorAll('button').forEach(node=>node.disabled=value);}
 function renderForm(){
  clearSecrets();body.replaceChildren();if(!canManage){provider.disabled=true;body.append(element('p',{},'Ask a business owner or admin to link a service.'));return;}
  const definition=connectorCatalog.find(c=>c.id===provider.value);if(!definition)return;
  const saved=connections.find(c=>c.provider===definition.id),fields=element('div');
  const domain=input({name:'domain',value:saved?.domain||'',required:true,autocomplete:'off',placeholder:'store.myshopify.com'});
  const clientId=input({name:'client_id',type:'password',autocomplete:'off',required:true}),clientSecret=input({name:'client_secret',type:'password',autocomplete:'new-password',required:true}),token=input({name:'access_token',type:'password',autocomplete:'new-password',required:true});
  clearSecrets=()=>{clientId.value=clientSecret.value=token.value='';};
  const methods=definition.id==='shopify'&&oauthEnabled?[{value:'oauth',label:'Connect through Shopify'},...definition.methods]:definition.methods;
  const method=select(methods,{value:methods[0].value,label:`${definition.label} credential type`,onChange:()=>{clearSecrets();renderFields();}});
  function renderFields(){fields.replaceChildren(...(definition.id==='shopify'?[field('Store domain',domain)]:[]),...(method.value==='oauth'?[]:method.value==='client_credentials'?[field('Client ID',clientId),field('Client secret',clientSecret)]:[field(definition.id==='whatnot'?'Personal access token':'Admin API access token',token)]));}
  renderFields();const form=element('form',{'aria-label':`${definition.label} connection`},[field('Credential type',method),fields,element('p',{className:'merchant-muted'},definition.help),button(saved?.status==='connected'?'Replace credentials':'Verify and connect',{type:'submit',variant:'primary'})]);
  form.addEventListener('submit',event=>{event.preventDefault();if(!form.reportValidity())return;const payload=method.value==='oauth'?{action:'authorize',domain:domain.value,expected_version:saved?.version||0}:{action:'save',provider:definition.id,expected_version:saved?.version||0,auth_method:method.value,...(definition.id==='shopify'?{domain:domain.value}:{}),...(method.value==='client_credentials'?{client_id:clientId.value,client_secret:clientSecret.value}:{access_token:token.value})};mutate(payload);});body.append(form);
 }
 function renderList(){
  const rows=connections.map(c=>element('tr',{},[element('td',{},connectorCatalog.find(p=>p.id===c.provider)?.label||c.provider),element('td',{},c.label),element('td',{},c.domain),element('td',{},c.status),element('td',{},canManage?stack([button('Reconnect',{'aria-label':`Reconnect ${c.provider}`,onClick:()=>{provider.value=c.provider;renderForm();}}),button('Disconnect',{'aria-label':`Disconnect ${c.provider}`,disabled:c.status!=='connected',onClick:()=>{if(confirm(`Disconnect ${c.label}? Saved inventory and show plans stay.`))mutate({action:'disconnect',provider:c.provider,expected_version:c.version});}})],{direction:'row'}):'Managed by business admin')]));
  list.replaceChildren(element('div',{style:{overflow:'auto'}},element('table',{'data-ui':'table'},[element('caption',{},'Saved business connections'),element('thead',{},element('tr',{},['Connector','Account','Domain','Status','Actions'].map(label=>element('th',{scope:'col'},label)))),element('tbody',{},rows)])),...(!rows.length?[element('p',{},'No connections saved for this workspace.')]:[]));
 }
 async function refresh(){if(!scope)return;const current=++generation;controller?.abort();controller=new AbortController();clearSecrets();body.replaceChildren();list.replaceChildren();status.replaceChildren(element('p',{role:'status'},'Loading connections…'));
  try{const data=await client.call('/connections',{...scope,signal:controller.signal});if(current!==generation)return;connections=data.connections;canManage=data.canManage;oauthEnabled=data.shopifyOAuth===true;busy=false;status.replaceChildren();provider.disabled=!canManage;renderForm();renderList();}catch(error){if(current===generation){busy=false;status.replaceChildren(banner(error.message,{tone:'danger'}),button('Retry',{onClick:refresh}));}}
 }
 root.connect=value=>{root.disconnect();scope={...value};rules.connect(scope);whatnotDefaults.connect(scope);refresh();};root.disconnect=()=>{generation++;controller?.abort();scope=null;connections=[];canManage=false;busy=false;clearSecrets();rules.disconnect();whatnotDefaults.disconnect();provider.value='shopify';provider.disabled=true;body.replaceChildren();list.replaceChildren();status.replaceChildren(element('p',{},'Sign in and choose a workspace.'));};root.refresh=refresh;root.clearSecrets=()=>clearSecrets();root.dispose=root.disconnect;root.disconnect();return root;
}
