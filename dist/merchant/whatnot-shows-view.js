import {element} from '../atoms/ui.js';
import {button,field,select} from '../atoms/inputs.js';
import {stack} from '../atoms/layout.js';
import {banner} from '../atoms/overlays.js';
import {createWhatnotShowsSource} from './whatnot-shows-source.js';
export function createWhatnotShowsView({client,onPlan}){
 const list=element('ul',{'aria-label':'Existing Whatnot shows'}),notice=element('div',{'aria-live':'polite'});
 const filter=select(['scheduled','live','stopped','ended','cancelled'].map(value=>({value,label:value[0].toUpperCase()+value.slice(1)})),{label:'Whatnot show status',value:'scheduled',onChange:()=>source.load({status:filter.value})});
 const refresh=button('Load Whatnot shows',{onClick:()=>source.load({status:filter.value})}),more=button('Load more Whatnot shows',{hidden:true,onClick:()=>source.load({append:true})});
 const root=stack([element('h2',{},'Connected Whatnot shows'),element('p',{className:'merchant-muted'},'Shows from your connected seller account. Choose an available event to set up its running order below. Create new events in Whatnot; loading this list does not change your saved plans.'),stack([field('Whatnot show status',filter),refresh],{direction:'row'}),notice,list,more],{className:'merchant-remote-shows'});
 const source=createWhatnotShowsSource({client,onChange:state=>{
  const loading=state.phase==='loading',disconnected=state.phase==='disconnected';filter.disabled=refresh.disabled=loading||disconnected;filter.value=state.status;refresh.textContent=state.checkedAt?'Refresh Whatnot shows':'Load Whatnot shows';more.disabled=loading;more.hidden=!state.nextCursor;
  notice.replaceChildren(...(state.error?[banner(state.error,{tone:'danger'})]:[element('p',{role:'status'},loading?'Loading Whatnot shows…':disconnected?'Sign in and choose a workspace.':state.phase==='idle'?'Load your existing shows when ready.':!state.shows.length?'No Whatnot shows with this status.':`${state.shows.length} shows loaded · ${new Date(state.checkedAt).toLocaleTimeString()}`)]));
  list.replaceChildren(...state.shows.map(show=>{
   let time='No scheduled start';if(show.scheduledStartAt&&Number.isFinite(Date.parse(show.scheduledStartAt)))time=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(show.scheduledStartAt));
   const row=element('li',{},[element('strong',{},show.title),element('p',{},`${show.status} · ${time}`)]);
   if(onPlan&&['scheduled','live','stopped'].includes(show.status))row.append(button('Set up running order',{onClick:()=>{try{onPlan(show);}catch(error){notice.replaceChildren(banner(error.message,{tone:'danger'}));}}}));
   try{const url=new URL(show.url);if(url.protocol==='https:'&&['whatnot.com','www.whatnot.com'].includes(url.hostname)&&!url.username&&!url.password)row.append(element('a',{href:url.href,target:'_blank',rel:'noopener noreferrer'},'Open in Whatnot'));}catch{}
   return row;
  }));
 }});
 root.loadAvailable=()=>{if(source.state.phase==='idle')return source.load({status:'scheduled'});};
 root.connect=scope=>source.connect(scope);root.disconnect=()=>source.disconnect();root.dispose=()=>{source.dispose();root.replaceChildren();};root.disconnect();return root;
}
