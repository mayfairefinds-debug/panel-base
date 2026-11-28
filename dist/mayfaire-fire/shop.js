import {createPublicShare} from '../components/public-share.js';
import {PanelWorkspace} from '../components/workspace.js';
import '../components/panels.js';
import {element} from '../atoms/ui.js';
import {createUniqueCart,formatPrice} from './cart.js';
import {BRAND_STORY} from './story.js';

const imageURL=value=>{try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;}catch{return null;}};
function photo(image,{className='',alt='',loading='lazy'}={}){
  const src=imageURL(image?.url);
  return src?element('img',{src,alt:image.altText||alt,loading,decoding:'async',referrerPolicy:'no-referrer',className,onError:event=>event.currentTarget.replaceWith(element('span',{className:'no-image','aria-label':'Photo not available'},'✦'))}):element('span',{className:'no-image','aria-label':'Photo not available'},'✦');
}
const action=(label,handler,attrs={})=>element('button',{type:'button','data-atom':'button',onClick:handler,...attrs},label);

export function mountMayfaireShop(root,{storefront,collectionHandle='mayfaire-fire',softwareProductId='',softwareReady=false}={}){
  const $=selector=>root.querySelector(selector),workspace=$('#fire-workspace'),inventory=$('#fire-inventory'),viewer=$('#fire-viewer'),bag=$('#fire-cart');
  const controller=new PanelWorkspace(workspace,{stackBelow:760,tabStart:24}),cart=createUniqueCart();
  const life=new AbortController(),products=new Map();let pageCursor=null,hasMore=false,catalogBusy=false,selectedId=null,selectedProduct=null,selectedVariant=null,selectionController,checkoutController,checkoutBusy=false,disposed=false;
  const listen=(node,event,handler)=>node.addEventListener(event,handler,{signal:life.signal});
  const status=$('[data-catalog-status]'),list=$('[data-product-list]'),host=$('[data-viewer]'),cartStatus=$('[data-cart-status]'),checkoutLink=$('[data-checkout-link]');
  function layout(){
    const width=workspace.clientWidth,height=workspace.clientHeight,mobile=width<760,gap=12;
    const rail=mobile?width-gap*2:Math.max(245,Math.min(380,Math.round(width*.25)));
    if(mobile){if(inventory.getAttribute('edge')!=='left'){inventory.setAttribute('edge','left');inventory.removeAttribute('open');}}
    else if(inventory.hasAttribute('edge')){inventory.removeAttribute('edge');inventory.removeAttribute('open');}
    {
      for(const [panel,x,y,w,h]of [[inventory,gap,gap,rail,height-gap*2],[viewer,mobile?gap:rail+gap*2,gap,mobile?width-gap*2:width-rail-gap*3,height-gap*2]]){
        for(const [key,value]of Object.entries({x,y,w,h}))panel.style.setProperty(`--${key}`,`${value}px`);
      }
    }
    controller.layout();
  }
  const resize=new ResizeObserver(layout);resize.observe(workspace);layout();
  function openBag(){if(!bag.hasAttribute('open'))bag.toggle();$('[data-close-cart]').focus({preventScroll:true});}
  function invalidateCheckout(){checkoutController?.abort();checkoutLink.hidden=true;checkoutLink.removeAttribute('href');checkoutBusy=false;$('[data-checkout]').hidden=false;$('[data-checkout]').disabled=cart.size===0;}
  function browse(){inventory.hidden=false;inventory.restore();inventory.scrollIntoView({block:'start',behavior:'instant'});$('[data-search]').focus({preventScroll:true});}

  const story=element('article',{className:'brand-story',id:'story'});
  const hero=element('section',{className:'brand-hero'},[
    element('div',{className:'hero-copy'},[
      element('span',{className:'kicker'},'NATURAL MATERIALS. INDIVIDUAL CREATIONS.'),
      element('h1',{},['From the Earth.',element('br'),element('em',{},'Through My Hands.'),element('br'),'Unlike Anything Else.']),
      element('p',{},'Natural gemstones · Hand-treated silk · Copper · Hand-knotted creations'),
      action('Discover the creations',browse,{className:'hero-action','data-atom':null}),
    ]),
    element('div',{className:'hero-art','aria-hidden':'true'},[element('img',{src:'mayfaire-fire/materials.svg',alt:'',width:480,height:620}),element('small',{},'STONE · SILK · COPPER — A MATERIAL STUDY')]),
  ]);story.append(hero);
  BRAND_STORY.forEach((blocks,index)=>{
    const section=element('section',{className:'story-section'});
    for(const block of blocks){
      if(index===0&&['label','subtitle'].includes(block.kind))continue;
      if(index===0&&block.kind==='strong'&&block.text.startsWith('Natural Gemstones'))continue;
      if(block.kind==='action'){section.append(action(block.text,browse,{className:'story-action'}));continue;}
      const tag=block.kind==='heading'?'h2':block.kind==='label'?'span':'p';
      section.append(element(tag,{className:block.kind==='label'?'kicker':block.kind==='strong'?'strong':''},block.kind==='em'?element('em',{},block.text):block.text));
    }
    story.append(section);
  });
  let publicSharing;
  const clearSharing=()=>{publicSharing?.dispose();publicSharing=null;};
  function showStory(){
    clearSharing();
    selectionController?.abort();selectedId=null;selectedProduct=null;selectedVariant=null;
    host.replaceChildren(story);viewer.setAttribute('title','MayFaire Fire');viewer.restore();renderList();
    if(inventory.hasAttribute('edge')&&inventory.hasAttribute('open'))inventory.close();
    viewer.shadowRoot.querySelector('[part=body]').scrollTop=0;
  }
  function renderList(){
    const term=$('[data-search]').value.trim().toLocaleLowerCase();
    const shown=[...products.values()].filter(p=>`${p.title} ${p.description}`.toLocaleLowerCase().includes(term));
    list.replaceChildren(...shown.map(product=>element('li',{},action('',()=>selectProduct(product.id),{
      className:'product-pick','data-atom':null,'data-product-id':product.id,'aria-pressed':String(selectedId===product.id),
    }))));
    [...list.children].forEach((row,index)=>{
      const product=shown[index];row.firstChild.append(photo(product.featuredImage,{alt:product.title}),element('span',{},[
        element('strong',{},product.title),element('small',{},product.availableForSale===false?'Currently unavailable':formatPrice(product.priceRange?.minVariantPrice)),
      ]));
    });
    $('[data-empty]').hidden=products.size>0;
    if(!catalogBusy)status.textContent=products.size?`${shown.length} of ${products.size} loaded creations${hasMore?' · more to discover':''}`:'The collection is taking shape.';
    $('[data-load-more]').hidden=!hasMore;
  }
  async function loadCatalog(){
    if(catalogBusy||disposed)return;catalogBusy=true;status.textContent='Opening the collection…';$('[data-load-more]').disabled=true;$('[data-retry]').hidden=true;
    try{
      const page=await storefront.catalog({first:12,after:pageCursor,collectionHandle,signal:life.signal});if(disposed)return;
      if(page.pageInfo.hasNextPage&&(!page.pageInfo.endCursor||page.pageInfo.endCursor===pageCursor))throw Error('The next collection page could not be loaded.');
      for(const product of page.nodes)products.set(product.id,product);
      pageCursor=page.pageInfo.endCursor;hasMore=page.pageInfo.hasNextPage;
    }catch(error){if(!disposed&&!life.signal.aborted){status.textContent='The collection could not be opened. Please try again.';$('[data-retry]').hidden=false;}}
    finally{catalogBusy=false;if(!disposed){$('[data-load-more]').disabled=false;const failed=!$('[data-retry]').hidden;const message=status.textContent;renderList();if(failed)status.textContent=message;}}
  }
  function updateAddButton(){
    const button=host.querySelector('[data-add-piece]');if(!button)return;
    const digital=selectedProduct?.id===softwareProductId;
    button.disabled=checkoutBusy||!selectedVariant?.availableForSale||cart.has(selectedId)||digital&&!softwareReady||selectedVariant?.requiresShipping!==true;
    button.textContent=cart.has(selectedId)?'Already in your bag':!selectedVariant?.availableForSale?'Currently unavailable':digital?'Explore Panel Base':'Add this piece to your bag';
  }
  function renderProduct(product){
    const isSoftware=product.id===softwareProductId;
    selectedVariant=product.variants.nodes.find(v=>v.availableForSale)||product.variants.nodes[0];
    const main=element('figure',{className:'piece-gallery'}),thumbnails=element('div',{className:'piece-thumbnails','aria-label':'Piece photographs'});
    const photos=product.images?.nodes||[];
    function pickPhoto(index){main.replaceChildren(photo(photos[index],{alt:product.title,loading:'eager'}));main.setAttribute('aria-label',photos.length?`Photograph ${index+1} of ${photos.length}`:'Photograph not available');[...thumbnails.children].forEach((node,i)=>node.setAttribute('aria-pressed',String(i===index)));}
    photos.forEach((image,index)=>thumbnails.append(action('',()=>pickPhoto(index),{'data-atom':null,'aria-label':`View photograph ${index+1}`,'aria-pressed':String(index===0)})));
    [...thumbnails.children].forEach((node,index)=>node.append(photo(photos[index],{alt:''})));pickPhoto(0);
    const price=element('p',{className:'piece-price'},formatPrice(selectedVariant?.price));
    const page=element('article',{className:'piece-page'},[
      action('← The making of MayFaire Fire',showStory,{className:'piece-back','data-atom':null}),main,thumbnails,
      element('span',{className:'kicker'},isSoftware?'THE TOOLS I USE':'ONE PIECE. ITS OWN CHARACTER.'),element('h1',{},product.title),price,
    ]);
    if(product.variants.nodes.length>1){
      const select=element('select',{'data-atom':'select','aria-label':'Choose a piece option',onChange:event=>{selectedVariant=product.variants.nodes.find(v=>v.id===event.target.value);price.textContent=formatPrice(selectedVariant?.price);updateAddButton();}},product.variants.nodes.map(v=>element('option',{value:v.id,selected:v.id===selectedVariant?.id,disabled:!v.availableForSale},v.title)));
      page.append(select);
    }
    page.append(element('p',{className:'piece-copy'},product.description));
    if(product.onlineStoreUrl){
      try{publicSharing=createPublicShare({url:product.onlineStoreUrl,title:product.title,image:imageURL(photos[0]?.url),destinations:['pinterest','email']});page.append(publicSharing);}catch{page.append(element('p',{className:'quiet'},'Public sharing is unavailable for this piece.'));}
    }
    if(isSoftware){
      page.append(element('p',{className:'quiet'},'Panel Base is the website foundation I use. Digital delivery is still being prepared.'),element('a',{href:'https://panel-base.site',target:'_blank',rel:'noopener noreferrer'},'Explore the program and working examples ↗'));
    }else{
      page.append(element('div',{className:'piece-actions'},[action('Add this piece to your bag',addSelected,{'data-add-piece':''}),element('span',{className:'quiet'},'Only one exists.')]),element('p',{className:'quiet'},'Your bag is not a reservation. Shopify checks stock again before payment.'));
    }
    if(product.variants.pageInfo?.hasNextPage)page.append(element('p',{className:'quiet'},'More options are available in the main shop.'));
    host.replaceChildren(page);updateAddButton();viewer.shadowRoot.querySelector('[part=body]').scrollTop=0;
  }
  async function selectProduct(id){
    clearSharing();
    selectionController?.abort();selectionController=new AbortController();const signal=selectionController.signal;
    selectedId=id;selectedProduct=null;selectedVariant=null;host.replaceChildren(element('p',{className:'story-loading',role:'status'},'Opening this piece…'));renderList();viewer.restore();
    if(workspace.clientWidth<760){inventory.close();viewer.scrollIntoView({block:'start',behavior:'instant'});}
    try{
      const product=await storefront.product(id,{signal});if(disposed||signal.aborted||selectedId!==id)return;
      if(!product)throw Error('This piece is no longer available.');
      selectedProduct=product;viewer.setAttribute('title',product.title);renderProduct(product);
    }catch(error){if(!disposed&&!signal.aborted)host.replaceChildren(element('div',{className:'story-loading'},[element('p',{role:'status'},error.message),action('Try this piece again',()=>selectProduct(id)),action('Back to the making story',showStory)]));}
  }
  function renderCart(){
    const pieces=cart.snapshot();$('[data-cart-count]').textContent=String(pieces.length);$('[data-cart-empty]').hidden=pieces.length>0;
    $('[data-cart-list]').replaceChildren(...pieces.map(piece=>element('li',{className:'cart-row','data-cart-product':piece.productId},[
      photo(piece.image,{alt:piece.title}),element('div',{},[element('h3',{},piece.title),element('p',{},`${formatPrice(piece.price)} · one unique piece`),action('Remove',()=>{if(checkoutBusy)return;cart.remove(piece.productId);invalidateCheckout();cartStatus.textContent='Piece removed from your bag.';renderCart();},{'data-atom':null,'aria-label':`Remove ${piece.title}`,disabled:checkoutBusy})]),
    ])));
    const total=pieces.reduce((sum,piece)=>sum+Number(piece.price.amount),0);
    $('[data-subtotal]').textContent=formatPrice({amount:total.toFixed(2),currencyCode:pieces[0]?.price.currencyCode||'USD'});
    $('[data-checkout]').disabled=!pieces.length||checkoutBusy;updateAddButton();
    bag.summary={label:'Your bag',icon:'grid',items:[{id:'pieces',label:'Pieces',value:pieces.length,format:'number'}]};
  }
  function addSelected(){
    if(disposed||checkoutBusy||!selectedProduct||selectedProduct.id!==selectedId||selectedId===softwareProductId)return;
    try{const added=cart.add(selectedProduct,selectedVariant);invalidateCheckout();cartStatus.textContent=added?'Added to your bag. This does not reserve the piece.':'This unique piece is already in your bag.';renderCart();openBag();}catch(error){cartStatus.textContent=error.message;openBag();}
  }
  async function checkout(){
    if(checkoutBusy||!cart.size||disposed)return;
    invalidateCheckout();checkoutBusy=true;checkoutController=new AbortController();const signal=checkoutController.signal,revision=cart.revision,pieces=cart.snapshot();
    renderCart();cartStatus.textContent='Checking each piece before opening checkout…';
    try{
      const checked=[];
      for(let start=0;start<pieces.length;start+=4){checked.push(...await Promise.all(pieces.slice(start,start+4).map(async piece=>{
        const product=await storefront.product(piece.productId,{signal}),variant=product?.variants.nodes.find(v=>v.id===piece.variantId);
        if(!variant?.availableForSale||variant.requiresShipping!==true)throw Error(`${piece.title} is no longer available. Remove it to continue with the other pieces.`);
        if(variant.price.currencyCode!==piece.price.currencyCode||variant.price.amount!==piece.price.amount)throw Error(`${piece.title} has an updated price. Open the piece again to review its new price, then remove and re-add it.`);
        return variant.id;
      })));}
      if(signal.aborted||disposed||revision!==cart.revision)return;
      const url=await storefront.checkout(checked,{signal});if(signal.aborted||disposed||revision!==cart.revision)return;
      checkoutLink.href=url;checkoutLink.hidden=false;$('[data-checkout]').hidden=true;cartStatus.textContent='Your checkout is ready. Shopify will confirm stock and the final total when you pay.';
    }catch(error){if(!signal.aborted&&!disposed)cartStatus.textContent=error.message||'Checkout could not be prepared. Please try again.';}
    finally{if(!signal.aborted&&!disposed){checkoutBusy=false;renderCart();}}
  }
  for(const button of root.querySelectorAll('[data-story]'))listen(button,'click',event=>{event.preventDefault();showStory();});
  for(const button of root.querySelectorAll('[data-browse]'))listen(button,'click',browse);
  listen($('[data-open-cart]'),'click',()=>bag.hasAttribute('open')?bag.close():openBag());for(const button of root.querySelectorAll('[data-close-cart]'))listen(button,'click',()=>bag.close());
  listen($('[data-search]'),'input',renderList);listen($('[data-load-more]'),'click',loadCatalog);listen($('[data-retry]'),'click',loadCatalog);listen($('[data-checkout]'),'click',checkout);
  listen(workspace,'panel-change',event=>{if(event.detail.action==='Closed'&&event.target===bag)$('[data-open-cart]').focus({preventScroll:true});if(event.detail.action==='Closed'&&event.target===inventory)$('[data-browse]').focus({preventScroll:true});});
  showStory();renderCart();loadCatalog();
  return Object.freeze({dispose(){disposed=true;clearSharing();life.abort();selectionController?.abort();checkoutController?.abort();resize.disconnect();controller.dispose();cart.clear();checkoutLink.removeAttribute('href');},cart});
}
