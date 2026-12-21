import {bindPublicShare} from './public-share-actions.js';
class PublicItemShare extends HTMLElement{
 connectedCallback(){
  if(this.actions)return;
  const details=this.querySelector('details');if(!details)return;
  try{
   this.actions=bindPublicShare(details,{url:this.dataset.url,title:this.dataset.title,image:this.dataset.image||null,
    destinations:[...(this.dataset.pinterest==='true'?['pinterest']:[]),...(this.dataset.facebookAppId?['facebook']:[]),...(this.dataset.email==='true'?['email']:[])],
    facebookAppId:this.dataset.facebookAppId||null},{messages:JSON.parse(this.dataset.messages)});
   details.querySelector('[data-share-copy]').hidden=false;
  }catch{
   for(const node of details.querySelectorAll('[data-share-native],[data-share-copy],[data-share-destination]'))node.hidden=true;
  }
 }
 disconnectedCallback(){this.actions?.dispose();this.actions=null;}
}
if(!customElements.get('public-item-share'))customElements.define('public-item-share',PublicItemShare);
