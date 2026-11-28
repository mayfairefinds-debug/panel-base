import { publicShare } from '../core/public-share.js';
import { element } from '../atoms/ui.js';
import { button, input, field } from '../atoms/inputs.js';
import { stack } from '../atoms/layout.js';
import { bindPublicShare } from './public-share-actions.js';
export function createPublicShare(source,options){
 const config=publicShare(source),root=element('details',{'data-public-share':'',style:{minWidth:'0',maxWidth:'100%'}},[
  element('summary',{},'Share public link'),
  stack([button('Share with device',{'data-share-native':''}),button('Copy link',{'data-share-copy':''}),
   ...config.destinations.map(id=>element('a',{'data-share-destination':id},id==='pinterest'?'Save to Pinterest':id==='facebook'?'Share on Facebook':'Share by email')),
   ...(config.destinations.includes('pinterest')&&!config.image?[element('p',{},'Pinterest needs a supplied public image.')]:[]),
   ...(config.destinations.includes('facebook')&&!config.facebookAppId?[element('p',{},'Facebook sharing needs the site’s public app ID.')]:[]),
   field('Public canonical URL',input({readOnly:true,'data-share-url':'',style:{width:'100%',minWidth:'0',boxSizing:'border-box'}})),
   element('p',{role:'status','data-share-status':''})])
 ]);
 const actions=bindPublicShare(root,config,options);root.snapshot=actions.snapshot;root.dispose=()=>{actions.dispose();root.replaceChildren();};return root;
}
