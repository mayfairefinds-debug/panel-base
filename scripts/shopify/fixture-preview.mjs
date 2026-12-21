import {readFile, mkdtemp, writeFile, mkdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {themeFiles} from '../build-shopify-theme.mjs';

// Test tool only. The installed theme never imports this file or a Liquid runtime.
export async function fixturePreview({liquidModule = process.env.PANEL_LIQUID_MODULE, files: providedFiles} = {}) {
  if (!liquidModule) throw Error('Set PANEL_LIQUID_MODULE to an installed liquidjs module (development tool only).');
  const {Liquid} = createRequire(import.meta.url)(liquidModule);
  const files = providedFiles || await themeFiles(), root = await mkdtemp(join(tmpdir(), 'panel-liquid-fixture-'));
  function prepare(source) {
    return source.replace(/{%\s*(schema|doc)\s*%}[\s\S]*?{%\s*end\1\s*%}/g, '')
      .replace(/{%\s*(?:style|stylesheet)\s*%}/g, '<style>').replace(/{%\s*end(?:style|stylesheet)\s*%}/g, '</style>')
      .replace(/{%\s*layout false\s*%}/g, '')
      .replace(/{%\s*render block\s*%}/g, '<div data-app-fixture>App block fixture</div>')
      .replace(/{%\s*form '([^']+)'([^%]*)%}/g, (_, type, args) => {
        const action = {product: '/cart/add', contact: '/contact-fixture', localization: '/localization-fixture', storefront_password: '/password-fixture', customer: '/newsletter-fixture', new_comment: '/comment-fixture'}[type];
        if (!action) throw Error('Unhandled fixture form: ' + type);
        const id = args.match(/id:\s*([a-z_]+)/)?.[1];
        return `<form method="post" action="${action}"${id ? ` id="{{ ${id} }}"` : ''}>`;
      }).replace(/{%\s*endform\s*%}/g, '</form>')
      .replace(/{%\s*paginate (.*?) by ([^%]*?)\s*%}/g, (_, items, size) => `{% assign paginate = fixture_paginate %}`)
      .replace(/{%\s*endpaginate\s*%}/g, '');
  }
  for (const [path, bytes] of files) {
    const target = join(root, path); await mkdir(resolve(target, '..'), {recursive: true});
    await writeFile(target, path.endsWith('.liquid') ? prepare(bytes.toString()) : bytes);
  }
  const engine = new Liquid({root: [join(root, 'snippets'), join(root, 'sections')], extname: '.liquid', strictFilters: true});
  const escape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const money = amount => new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'}).format(Number(amount || 0) / 100);
  engine.registerFilter('money_with_currency', amount => money(amount) + ' USD');
  engine.registerFilter('money_without_currency', amount => (Number(amount || 0) / 100).toFixed(2));
  engine.registerFilter('asset_url', name => '/assets/' + name);
  engine.registerFilter('stylesheet_tag', url => `<link rel="stylesheet" href="${escape(url)}">`);
  engine.registerFilter('image_url', image => '/fixture-image.svg?kind=' + escape(image?.kind || 'pendant'));
  engine.registerFilter('image_tag', (url, ...attributes) => `<img src="${url}" width="800" height="1000" alt="Illustrative fixture product" ${attributes.filter(Array.isArray).map(([key, value]) => `${key}="${escape(value)}"`).join(' ')}>`);
  engine.registerFilter('placeholder_svg_tag', () => '<img src="/fixture-image.svg?kind=hero" alt="Illustrative fixture collection" width="800" height="1000">');
  engine.registerFilter('structured_data', object => JSON.stringify({'@context': 'https://schema.org', '@type': 'Product', name: object.title}));
  engine.registerFilter('default_errors', () => '');
  engine.registerFilter('payment_button', () => '<button type="button" data-fixture-express>Fixture express checkout</button>');
  engine.registerFilter('payment_terms', () => '<p data-fixture-terms>Fixture payment terms</p>');
  engine.registerFilter('font_modify', value => value);
  engine.registerFilter('font_face', () => '');
  engine.registerFilter('format_address', address => '<p>' + escape(address?.address1 || 'Fixture street') + '</p>');
  engine.registerFilter('login_button', () => '<button type="button" data-fixture-follow>Follow on Shop fixture</button>');
  engine.registerFilter('shopify_asset_url', name => '/provider-fixture/' + name);
  engine.registerFilter('time_tag', date => `<time>${escape(date)}</time>`);
  engine.registerFilter('format_code', value => value);
  for (const name of ['video_tag', 'external_video_tag', 'model_viewer_tag']) engine.registerFilter(name, () => {throw Error('Media fixture not implemented: ' + name);});
  const locale = JSON.parse(files.get('locales/en.default.json'));
  engine.registerFilter('t', (key, ...params) => {
    let value = key.split('.').reduce((v, k) => v?.[k], locale);
    if (typeof value !== 'string') throw Error('Missing translation ' + key);
    for (const [name, text] of params) value = value.replaceAll(`{{ ${name} }}`, String(text));
    return escape(value);
  });
  const image = kind => ({kind, width: 800, height: 1000, alt: 'Illustrative fixture product'});
  const catalog = ['River stone pendant', 'Everyday cord', 'Quiet form earrings', 'Field bracelet'].map((title, i) => ({
    id: i + 1, title, url: '/products/piece-' + i, price: 1900 + i * 400, price_min: 1900 + i * 400, price_varies: false,
    available: true, featured_image: image(i % 2 ? 'bracelet' : 'pendant'), type: 'Objects & adornments', vendor: 'Fixture maker',
    has_only_default_variant: false, description: '<p>A fictional sample piece for testing the Panel Base Shopify theme. Shop content stays in Shopify.</p>',
    media: [{...image(i % 2 ? 'bracelet' : 'pendant'), media_type: 'image'}], selling_plan_groups: []
  }));
  const collection = {title: 'The everyday collection', url: '/collections/all', description: '<p>Small discoveries. A little character. Your own way of wearing them.</p>', products: catalog, filters: [], sort_options: [{value: 'title-ascending', name: 'Title A–Z'}, {value: 'price-ascending', name: 'Price low to high'}], default_sort_by: 'title-ascending'};
  let cart = [], note = '', requests = [];
  const routes = {root_url: '/', all_products_collection_url: '/collections/all', cart_url: '/cart', search_url: '/search', account_url: '/account-fixture', predictive_search_url: '/search/suggest', product_recommendations_url: '/recommendations/products'};
  const defaults = JSON.parse(files.get('config/settings_schema.json')).flatMap(group => group.settings || []);
  const settings = Object.fromEntries(defaults.filter(s => 'default' in s).map(s => [s.id, s.default]));
  for (const key of ['body_font', 'heading_font']) settings[key] = {family:'system-ui', fallback_families:'sans-serif',weight:key==='body_font'?400:600};
  for (const [i, item] of catalog.entries()) {item.media[0].id = 100+i;item.featured_media = item.media[0];}
  const menu = {links: [{title: 'Shop', url: '/collections/all', links: []}, {title: 'Our story', url: '/pages/story', links: []}, {title: 'Contact', url: '/pages/contact', links: []}]};
  async function sectionHTML(type, id, values, context, index, spec = {}) {
    const source = files.get('sections/' + type + '.liquid').toString(), schema = JSON.parse(source.match(/{% schema %}([\s\S]*?){% endschema %}/)[1]);
    const defaults = Object.fromEntries(schema.settings.filter(s => 'default' in s).map(s => [s.id, s.default]));
    const blocks = (spec.block_order || []).map(id => {
      const block = spec.blocks[id], definition = schema.blocks.find(b => b.type === block.type);
      const defaults = Object.fromEntries((definition.settings || []).filter(s => 'default' in s).map(s => [s.id, s.default]));
      const settings = {...defaults, ...block.settings};
      if (type === 'header' || type === 'footer') {
        if (settings.menu) settings.menu = menu;
        if (settings.logo) settings.logo = image('pendant');
      }
      if (type === 'panel-layout' || type === 'hero-carousel') {
        if (settings.collection) settings.collection = collection;
        if (settings.product) settings.product = catalog[0];
        if (settings.image) settings.image = image('pendant');
      }
      return {id, type: block.type, settings, shopify_attributes: `data-fixture-block="${id}"`};
    });
    const html = await engine.parseAndRender(prepare(source), {...context, section: {id, index, settings: {...defaults, ...values}, blocks}}, {globals: context});
    return `<div id="shopify-section-${id}" class="shopify-section">${html}</div>`;
  }
  async function renderPage(template, context) {
    const spec = JSON.parse(files.get('templates/' + template + '.json'));
    let html = '';
    for (const [index, id] of spec.order.entries()) {
      const section = spec.sections[id];
      if(section.type==='main-product'&&context.fixtureSharing){section.blocks.sharing={type:'sharing',settings:{}};section.block_order.push('sharing');}
      const fixtureSettings = section.type === 'panel-featured-collection' ? {collection} : {};
      if (section.type === 'main-product' && context.fixtureReorder) section.block_order.reverse();
      if (section.type === 'panel-layout') {
        const mode = context.fixturePanelMode;
        if (mode === 'column') fixtureSettings.direction = 'column';
        if (mode === 'catalog') section.blocks.collection.settings.content = 'catalog';
        for (const block of Object.values(section.blocks || {})) {
          if (block.settings.content === 'collection' && mode !== 'empty') block.settings.collection = 'fixture';
        }
        if (mode === 'media') {
          section.blocks.collection.settings = {content: 'image', image: 'fixture', heading: 'Fixture image'};
          section.blocks.story.settings = {content: 'product', product: 'fixture', heading: 'Fixture product'};
        }
        if (mode === 'four') {
          section.blocks.third = {type: 'panel', settings: {content: 'text', heading: 'Third panel', text: '<p>Third body</p>'}};
          section.blocks.fourth = {type: 'panel', settings: {content: 'text', heading: 'Fourth panel', text: '<p>Fourth body</p>'}};
          section.block_order.push('third', 'fourth');
        }
      }
      html += await sectionHTML(section.type, id, {...section.settings, ...fixtureSettings}, context, index + 1, section);
    }
    if (context.fixtureChapters) html += await sectionHTML('story-chapters', 'chapters', {heading: 'The making story'}, context, 4, {
      blocks: {materials: {type: 'chapter', settings: {heading: 'Materials', text: '<p>Fixture materials story.</p>'}}, making: {type: 'chapter', settings: {heading: 'Making', text: '<p>Fixture making story.</p>'}}},
      block_order: ['materials', 'making']
    });
    if (context.fixtureNewsletter) html += await sectionHTML('newsletter', 'newsletter', {}, context, 6);
    async function groupHTML(name) {
      const group = JSON.parse(files.get('sections/' + name + '-group.json'));
      let html = '';
      for (const id of group.order) {
        const section = group.sections[id], values = {...section.settings, menu};
        if (name === 'header' && context.fixtureMenuMode) {
          const settings = section.blocks.menu.settings, mode = context.fixtureMenuMode;
          if (mode === 'links') settings.menu_display = 'links';
          else settings.menu_display = 'hamburger';
          if (mode === 'right') settings.menu_alignment = 'end';
          if (mode === 'center') settings.menu_alignment = 'center';
          if (mode === 'icon') settings.menu_button_style = 'icon';
          if (mode === 'label') settings.menu_button_style = 'label';
          if (mode === 'pill') settings.menu_button_shape = 'pill';
          if (mode === 'outline') settings.menu_button_shape = 'outline';
          if (mode === 'grid') settings.menu_layout = 'grid';
        }
        if (context.fixtureBarMode === 'column') values.direction = 'column';
        if (context.fixtureBarMode === 'reordered') section.block_order.reverse();
        if (context.fixtureBarMode === 'fallback') {section.blocks = {};section.block_order = [];}
        if (context.fixtureBarMode === 'text') {
          section.blocks.message = {type: 'panel', settings: {content: 'text', text: '<p>Editable fixture message</p>'}};
          section.block_order.push('message');
        }
        html += await sectionHTML(section.type, id, values, context, 0, section);
      }
      return html;
    }
    const header = await groupHTML('header'), footer = await groupHTML('footer');
    let layout = prepare(files.get('layout/' + (spec.layout || 'theme') + '.liquid').toString());
    layout = layout.replace(/{% sections 'header-group' %}/g, header).replace(/{% sections 'footer-group' %}/g, footer);
    return engine.parseAndRender(layout, {...context, content_for_layout: html}, {globals: context});
  }
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      if (url.pathname === '/search/suggest') {
        const term = url.searchParams.get('q') || '';
        if (term==='failed') {res.writeHead(503).end('Fixture unavailable');return;}
        if (term==='slow') await new Promise(r => setTimeout(r, 700));
        const content = await sectionHTML('predictive-search','predictive-search',{}, {routes,predictive_search:{performed:true,terms:term,resources:{products:[{...catalog[0],title:term+' pendant'}],pages:[{title:'Our story',url:'/pages/story'}],queries:[{text:term+' collection',url:'/search?q='+encodeURIComponent(term)}]}}},1);
        res.setHeader('Content-Type','text/html');res.end(content);return;
      }
      if (url.pathname === '/recommendations/products') {
        const content = await sectionHTML('product-recommendations','recommendations',{intent:url.searchParams.get('intent'),heading:'Fixture recommendations'}, {routes,recommendations:{performed:true,products_count:catalog.length,products:catalog}},1);
        res.setHeader('Content-Type','text/html');res.end(content);return;
      }
      if (url.pathname.startsWith('/assets/')) {
        if (!files.has(url.pathname.slice(1))) {res.writeHead(404).end(); return;}
        res.setHeader('Content-Type', url.pathname.endsWith('.js') ? 'text/javascript' : 'text/css'); res.end(files.get(url.pathname.slice(1))); return;
      }
      if (url.pathname === '/fixture-image.svg') {
        const bracelet = url.searchParams.get('kind') === 'bracelet', hero = url.searchParams.get('kind') === 'hero';
        const bg = bracelet ? '#d5bfa7' : '#c3cdc0';
        res.setHeader('Content-Type', 'image/svg+xml');
        res.end(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000"><defs><linearGradient id="b"><stop stop-color="${bg}"/><stop offset="1" stop-color="#ede7dc"/></linearGradient><filter id="s"><feDropShadow dx="8" dy="18" stdDeviation="14" flood-opacity=".2"/></filter></defs><rect width="800" height="1000" fill="url(#b)"/><path d="M0 760L800 400v600H0" fill="#fff" opacity=".15"/><g filter="url(#s)">${bracelet ? '<ellipse cx="400" cy="530" rx="210" ry="190" fill="none" stroke="#916d45" stroke-width="36"/><ellipse cx="400" cy="530" rx="210" ry="190" fill="none" stroke="#b19364" stroke-width="26" stroke-dasharray="22 16"/>' : `<path d="M190 0q40 430 210 490Q570 430 610 0" fill="none" stroke="#5b503e" stroke-width="9"/><ellipse cx="400" cy="570" rx="${hero ? 104 : 90}" ry="130" fill="#718271"/><path d="M340 490q65-40 110 80" stroke="#b6c0ae" stroke-width="8" fill="none" opacity=".6"/><circle cx="400" cy="438" r="18" stroke="#aa8857" stroke-width="10" fill="none"/>`}</g></svg>`); return;
      }
      if (url.pathname === '/__fixture/requests') {res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(requests)); return;}
      if (url.pathname === '/__fixture/reset') {cart = []; note = ''; requests = []; res.end('reset'); return;}
      if (req.method === 'POST') {
        let body = ''; for await (const chunk of req) {body += chunk; if (body.length > 10000) throw Error('Fixture input too large');}
        const form = new URLSearchParams(body); requests.push({path: url.pathname, fields: [...form]});
        if (url.pathname === '/newsletter-fixture' || url.pathname === '/comment-fixture') {res.end('<h1>Fixture submission received</h1>');return;}
        if (url.pathname === '/cart/add') {
          const variant = Number(form.get('id')), quantity = Number(form.get('quantity'));
          if (!variant || !Number.isInteger(quantity) || quantity < 1 || variant % 10 !== 1) {res.writeHead(422).end('Fixture unavailable variant'); return;}
          const item = catalog[Math.floor(variant / 10) - 1]; if (!item) throw Error('Unknown fixture product');
          cart.push({...item, variantId: variant, quantity});
        } else if (url.pathname === '/cart') {
          const quantities = form.getAll('updates[]');
          cart = cart.map((item, index) => ({...item, quantity: Number(quantities[index])})).filter(item => item.quantity > 0);
          note = form.get('note') || '';
          if (form.has('checkout')) {res.writeHead(303, {Location: '/checkout-fixture'}).end(); return;}
        }
        res.writeHead(303, {Location: '/cart'}).end(); return;
      }
      if (url.pathname === '/cart/change') {cart.splice(Number(url.searchParams.get('line')) - 1, 1); res.writeHead(303, {Location: '/cart'}).end(); return;}
      if (url.pathname === '/checkout-fixture') {res.setHeader('Content-Type','text/html');res.end('<h1>Fixture checkout entry</h1><p>Local test only. No payment or Shopify order.</p>');return;}
      let template = 'index', title = 'Objects with a little character';
      const items = cart.map((item, index) => ({...item, product: item, variant: {title: 'Moss', quantity_rule: {increment: 1}}, original_line_price: item.price * item.quantity, final_line_price: item.price * item.quantity, line_level_discount_allocations: [], properties: {}, image: item.featured_image, url_to_remove: '/cart/change?line=' + (index + 1) + '&quantity=0'}));
      const context = {shop: {name: 'Panel Supply', url: 'https://fixture.example', policies: [], customer_accounts_enabled: url.searchParams.has('accounts')}, routes, settings: {...settings, color_scheme: url.searchParams.get('theme') || 'light'}, cart: {taxes_included:url.searchParams.has('taxes'),items, item_count: cart.reduce((n, item) => n + item.quantity, 0), total_price: items.reduce((n, item) => n + item.final_line_price, 0), 'empty?': !cart.length, note}, request: {locale: {iso_code: 'en'}, page_type: 'index'}, localization: {available_countries: [], available_languages: []}, current_page: 1, canonical_url: 'https://fixture.example' + url.pathname, additional_checkout_buttons: true, content_for_additional_checkout_buttons:'<button type="button" data-fixture-cart-express>Fixture cart express checkout</button>', powered_by_link:'<a href="//www.shopify.com" rel="nofollow">Powered by Shopify</a>', content_for_header: '<meta name="fixture-only" content="Local mock. Shopify rendering and checkout are not verified here.">', fixture_paginate: {pages: 1}, form: {}};
      if (url.pathname.startsWith('/products/')) {
        template = 'product'; const index = Number(url.pathname.split('-').pop()), base = catalog[index] || catalog[0];
        const selection = url.searchParams.get('option_values') || '101', available = selection === '101';
        const current = selection === '999' ? null : {id: base.id * 10 + (available ? 1 : 2), available, price: base.price + (available ? 0 : 500), quantity_rule: {min: 1, increment: 1}};
        context.product = {...base, selected_or_first_available_variant: current, options_with_values: [{name: 'Color', position: 1, values: [{id: 101, swatch:{color:'#536f51'}, name: 'Moss', selected: selection === '101', available: true}, {id: 102, swatch:{image:image('bracelet')}, name: 'Sand', selected: selection === '102', available: false}, {id: 999, name: 'No matching combination', selected: selection === '999', available: false}]}]};
        context.product['gift_card?'] = url.searchParams.has('gift');
        if (current) {
          current.featured_media = base.media[0];
          current.unit_price = 190;current.unit_price_measurement = {reference_value:100,reference_unit:'g'};
          current.store_availabilities = [{pick_up_enabled:true,available:current.available,pick_up_time:'Usually ready in 24 hours',location:{name:'Fixture pickup',address:{address1:'Fixture street'}}}];
        }
        title = base.title;
      } else if (url.pathname.startsWith('/collections/')) {template = 'collection'; context.collection = {...collection, sort_by: url.searchParams.get('sort_by')};title = collection.title;}
      else if (url.pathname === '/cart') {template = 'cart'; title = 'Your bag';}
      else if (url.pathname === '/search') {template = 'search'; context.search = {...collection, url: '/search', performed: url.searchParams.has('q'), terms: url.searchParams.get('q') || '', results: catalog.map(p => ({...p, object_type: 'product'}))};title = 'Search';}
      else if (url.pathname === '/blogs/stories/article') {template='article';context.blog={'comments_enabled?':true,'moderated?':false};context.article={title:'Fixture article',content:'<p>Article body.</p>',author:'Fixture author',published_at:'2026-11-20',comments:[{author:'Reader',created_at:'2026-11-20',content:'<p>A fixture comment.</p>'}]};title='Fixture article';}
      else if (url.pathname.startsWith('/pages/')) {template = url.pathname.endsWith('/contact') ? 'page.contact' : 'page';context.page = {title: template === 'page.contact' ? 'Contact' : 'Our story', content: '<p>A local fixture for the original Panel Base theme.</p>'}; title = context.page.title;}
      else if (url.pathname !== '/') {template = '404';title = 'Page not found';}
      context.request.page_type = template.split('.')[0]; context.page_title = title; context.page_description = 'Local demonstration of the Panel Base Shopify theme, using fictional products.';
      context.fixturePanelMode = url.searchParams.get('panels');
      context.fixtureSharing=url.searchParams.has('sharing');
      if(context.fixtureSharing)Object.assign(context.settings,{enable_product_sharing:true,share_pinterest:true,share_email:true,share_facebook_app_id:'123456'});
      context.collections = {all: collection};
      context.fixtureBarMode = url.searchParams.get('bars');
      context.fixtureMenuMode = url.searchParams.get('nav');
      context.fixtureReorder = url.searchParams.has('reorder');
      context.fixtureNewsletter = url.searchParams.has('newsletter');
      context.fixtureChapters = url.searchParams.has('chapters');
      const html = await renderPage(template, context);
      res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(html.replace('<body>', '<body><div style="background:#25312c;color:white;text-align:center;padding:5px 12px;font:12px system-ui">LOCAL FIXTURE PREVIEW · fictional catalog · no real checkout</div>'));
    } catch (error) {res.writeHead(500, {'Content-Type': 'text/plain'}).end(error.stack);}
  });
  return {server, dispose: async () => {if (server.listening) await new Promise(r => server.close(r));await rm(root, {recursive: true, force: true});}};
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const preview = await fixturePreview(); preview.server.listen(4177, '127.0.0.1', () => console.log('Local fixture only: http://127.0.0.1:4177'));
  for (const event of ['SIGINT', 'SIGTERM']) process.on(event, async () => {await preview.dispose(); process.exit();});
}
