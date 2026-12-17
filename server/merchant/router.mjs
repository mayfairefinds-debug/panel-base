import {persistentSessions} from './persistent-sessions.mjs';
import {shopifyOAuth} from './shopify-oauth.mjs';
import {passwordRecovery} from './password-recovery.mjs';
import {createWhatnotConnector} from './whatnot-connector.mjs';
import {createMarketplaceManager} from './marketplace-manager.mjs';
import {marketplaceSettings} from '../../dist/merchant/marketplace-policy.js';
import { showPreferences } from '../../dist/merchant/legacy/src/show-plan.mjs';
import { createShopifyConnector } from './shopify-connector.mjs';
import {weightToGrams} from '../../dist/merchant/legacy/src/measurements.mjs';
import { validFeedback } from '../../dist/merchant/legacy/src/feedback-options.mjs';
import { permissionsFor, permits } from '../../dist/merchant/legacy/src/permissions.mjs';
import { pricingState } from '../../dist/merchant/legacy/src/pricing-policy.mjs';
import { localSchedule } from '../../dist/merchant/legacy/src/local-schedule.mjs';
import {pricingDetails} from '../../dist/merchant/legacy/src/item-types.js';
import {makerConfirmation,publicListing,listingDisclaimer} from '../../dist/merchant/legacy/backend/_shared/listing-evidence.mjs';
import {productSEO} from '../../dist/core/product-seo.js';
import { auctionRules } from '../../dist/merchant/legacy/backend/_shared/auction-pricing.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { AppError, ACTIVE, uuid, intakeValues, reviewValues, money, validatePhoto, validatePublish } from '../../dist/merchant/legacy/domain.mjs';
import { preferences } from '../../dist/merchant/legacy/preferences.mjs';
import { adventureSettings } from '../../dist/merchant/legacy/src/adventure/rules.mjs';
import { feedbackReport } from '../../dist/merchant/legacy/src/adventure/feedback-context.mjs';
import { readSalesPlan, normalizeSalesPlan, SalesPlanError } from '../../dist/merchant/legacy/backend/_shared/sales_plan.mjs';

const root = dirname(fileURLToPath(import.meta.url));

export function createApp({ config, fetchImpl = fetch, sessionStore, authSessionStore, assetRoot = join(root,'dist'), publicOrigin, getAddress, shopifyApp = {} } = {}) {
  if (publicOrigin && (new URL(publicOrigin).protocol !== 'https:' || new URL(publicOrigin).origin !== publicOrigin)) {
    throw new Error('Set the public origin to a complete HTTPS origin without a path.');
  }
  const persistentAuth=authSessionStore?persistentSessions({config,store:authSessionStore,fetch:fetchImpl}):null;
  const recovery=passwordRecovery({config,fetch:fetchImpl,onReset:id=>persistentAuth?.revokeUser(id)});
  const secureCookie = publicOrigin ? '; Secure' : '';
  let activeRequests = 0;
  const sessions = new Map();
  const restored = sessionStore ? sessionStore.read().then(entries => { for (const [sid, value] of entries) sessions.set(sid, value); }) : Promise.resolve();
  const persistSessions = () => sessionStore ? sessionStore.write([...sessions]) : Promise.resolve();
  const cookie = (sid, rememberUntil) => `right2inv_adventure_session=${sid}; HttpOnly; SameSite=Strict; Path=/${secureCookie}${rememberUntil ? `; Max-Age=${Math.max(0, Math.floor((rememberUntil - Date.now()) / 1000))}` : ''}`;
  const locks = new Set();
  const thumbnailCache = new Map();
  const contextCache = new Map();
  const usageCache = new Map();
  async function upstream(path, { method = 'GET', body, token, headers = {}, timeout = 45000, signal } = {}) {
    if (!config?.url || !config?.key) throw new AppError('Supabase is not configured. See README for the client configuration.', 503);
    let response;
    try {
      response = await fetchImpl(`${config.url}${path}`, { method,
        headers: { apikey: config.key, ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body !== undefined && !(body instanceof Buffer) ? { 'Content-Type': 'application/json' } : {}), ...headers },
        body: body === undefined ? undefined : body instanceof Buffer ? body : JSON.stringify(body),
        signal: signal?AbortSignal.any([signal,AbortSignal.timeout(timeout)]):AbortSignal.timeout(timeout), redirect: 'error' });
    } catch { throw new AppError('Could not reach the backend. Your photos and form have been kept; retry when connected.', 502); }
    const text = await response.text();
    let data;
    try { data = text ? JSON.parse(text) : null; } catch { throw new AppError('The backend returned an unreadable response.', 502); }
    if (!response.ok) {
      const raw = data?.error_description || data?.msg || data?.message || data?.error || `Backend request failed (${response.status}).`;
      throw new AppError(typeof raw === 'string' ? raw.replace(/sk-[\w-]+/g, '[redacted]').slice(0, 600) : 'The backend rejected the request.', data?.code==='40001'?409:response.status);
    }
    return data;
  }
  async function sessionFor(req, needsWorkspace=true) {
    const token = req.headers.authorization?.match(/^Bearer ([^\s]+)$/)?.[1];
    if (!token) throw new AppError('Sign in to your shared inventory.', 401);
    const workspaceId = needsWorkspace ? uuid(req.headers['x-workspace-id']) : null;
    const user = await upstream('/auth/v1/user', { token });
    if (!user?.id) throw new AppError('Your session is no longer valid.', 401);
    return { accessToken: token, workspaceId, userId: uuid(user.id), email: user.email,
      request: (path, options = {}) => upstream(path, { ...options, token }) };
  }
  async function bodyOf(req, max = 25 * 1024 * 1024) {
    let length = 0; const chunks = [];
    for await (const chunk of req) { length += chunk.length; if (length > max) throw new AppError('The upload is too large.', 413); chunks.push(chunk); }
    try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); }
    catch { throw new AppError('Invalid request data.'); }
  }
  async function authoritativeRole(s) {
    const rows = await s.request(`/rest/v1/workspace_members?user_id=eq.${uuid(s.userId)}&workspace_id=eq.${uuid(s.workspaceId)}&select=workspace_id,role`);
    const membership = rows.find(row => row.workspace_id === s.workspaceId);
    if (!membership) throw new AppError('Workspace access was revoked. Sign in again.', 403);
    return membership.role || null;
  }
  async function requirePermission(s, permission) {
    const role = await authoritativeRole(s);
    if (!permits(role, permission)) throw new AppError('Your workspace role does not allow this action.', 403);
    return role;
  }
  async function authorizeConnection(s){if(!['owner','admin'].includes(await authoritativeRole(s)))throw new AppError('Only business owners and admins can manage connections.',403);}
  const oauth=shopifyOAuth({...shopifyApp,fetch:fetchImpl,authorize:authorizeConnection,
    save:(s,body)=>s.request('/functions/v1/store-connections',{method:'POST',body:{...body,workspace_id:s.workspaceId}})});
  const shopify = createShopifyConnector({ authorize: authoritativeRole });
  const whatnot = createWhatnotConnector({authorize:authoritativeRole});
  async function marketplaceContext(s, itemId) {
    const [own, company, connections, item] = await Promise.all([
      s.request(scoped('mayfaire_preferences',s,`user_id=eq.${s.userId}&select=preferences&limit=1`)),
      s.request(scoped('workspace_preferences',s,'select=preferences&limit=1')),
      s.request(scoped('store_connections',s,'select=id,provider,status,version,label&order=provider.asc')),
      itemId ? itemFor(s,itemId) : null,
    ]);
    const base=company[0]?.preferences?.marketplaces||{},personal=own[0]?.preferences?.marketplaces||{};
    return {item,connections,settings:marketplaceSettings({rules:{...base.rules,...personal.rules},enabled:{...base.enabled,...personal.enabled}})};
  }
  const marketplace = createMarketplaceManager({authorize:authoritativeRole,load:marketplaceContext,adapters:[
    {id:'shopify',name:'Shopify',capabilities:['createListing'],
      async preview(s,{input},{signal}){const result=await shopify.invoke(s,'publication-preview',input,{signal});if(!result.ok)throw new AppError(result.error,result.status);return result.data;},
      async invoke(s,operation,input,{signal}){if(operation!=='createListing')return {ok:false,code:'UNSUPPORTED'};const result=await shopify.invoke(s,'publish',input,{signal});if(!result.ok)throw new AppError(result.error,result.status);return result.data;}},
    {id:'whatnot',name:'Whatnot',capabilities:['getShows'],preview(){throw new AppError('Direct Whatnot publishing is unsupported.',409);},
      async invoke(s,operation,input,{signal}){if(operation!=='getShows')return {ok:false,code:'UNSUPPORTED'};const result=await whatnot.invoke(s,'shows',input,{signal});if(!result.ok)throw new AppError(result.error,result.status);return result.data;}},
  ]});
  function json(res, data, status = 200, headers = {}) {
    res.writeHead(status, { 'Content-Type': 'application/json', ...headers }); res.end(JSON.stringify(data));
  }
  function scoped(table, session, query = '') {
    return `/rest/v1/${table}?workspace_id=eq.${session.workspaceId}${query ? `&${query}` : ''}`;
  }
  async function itemFor(session, id) {
    const rows = await session.request(scoped('inventory_items', session, `id=eq.${uuid(id)}&select=*`));
    if (!rows.length) throw new AppError('This item was not found in your workspace.', 404);
    return rows[0];
  }
  const photosFor = (s, id) => s.request(scoped('inventory_photos', s,
    `item_id=eq.${uuid(id)}&upload_status=eq.uploaded&removed_at=is.null&order=sort_order&select=id,storage_key,sort_order,original_filename`));
  async function updateItem(s, item, values) {
    const rows = await s.request(scoped('inventory_items', s, `id=eq.${item.id}&version=eq.${item.version}`), {
      method: 'PATCH', body: values, headers: { Prefer: 'return=representation' },
    });
    if (!rows.length) throw new AppError('This item changed while you were editing. Reopen it to get the latest version; your edits are still here.', 409);
    return rows[0];
  }
  async function withItemLock(s, id, action) {
    const key = `${s.workspaceId}:${id}`;
    if (locks.has(key)) throw new AppError('An action on this item is still running. Please wait.', 409);
    locks.add(key); try { return await action(); } finally { locks.delete(key); }
  }
  async function sendResearch(s, item) {
    if (['published', 'draft', 'archived'].includes(item.status)) throw new AppError('This item cannot be sent back to AI.', 409);
    const photos = await photosFor(s, item.id);
    const expected = Number(item.source_device?.match(/^mayfaire-lite:photos=(\d{1,2})$/)?.[1] || 1);
    if (photos.length < expected) throw new AppError('Some photos have not finished uploading. Return to Add product and send this item again.');
    const result = await s.request('/functions/v1/research-inventory-item', { method: 'POST', body: { item_id: item.id, expected_version: item.version, retry: true } });
    if (result?.error) throw new AppError(result.error, 502); return result;
  }
  async function publishReviewed(s, item) {
    const profile = await s.request('/auth/v1/user');
    const policy = preferences(profile.user_metadata?.mayfaire_lite_preferences?.[s.workspaceId]).shows.pricing;
    const state = pricingState(item,{policy});
    const plan = readSalesPlan(item);
    if (state.mode === 'auto' && state.priceMinor !== item.approved_price_minor || item.inspection_results?.auction_pricing?.mode === 'auto' && plan.destinations.includes('whatnot') && state.startMinor !== plan.whatnotAuctionPriceMinor) throw new AppError('Automatic pricing changed. Reopen full review and save the current policy before publication.',409);
    validatePublish(item, (await photosFor(s, item.id)).length);
    const creditStatus = await s.request('/rest/v1/rpc/right2inv_credit_status', { method: 'POST', body: {} });
    const result = await s.request('/functions/v1/create-shopify-draft', { method: 'POST', body: { item_id: item.id, expected_version: item.version }, timeout: 120000 });
    if (result?.status !== 'published') throw new AppError(result?.error || 'Shopify has not confirmed publication. Refresh the queue before retrying.', 502);
    if (creditStatus.mode === 'owner_unlimited') {
      try {
        result.creditReceipt = await s.request('/rest/v1/rpc/right2inv_record_approval', {
          method: 'POST', body: { p_workspace_id: s.workspaceId, p_product_ref: item.id },
        });
      } catch {
        result.creditReceiptPending = true;
      }
    }
    return result;
  }
  const server = http.createServer(async (req, res) => {
    if (req.url !== '/api/health') { activeRequests++; res.once('close', () => { activeRequests--; }); }
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' blob:; connect-src 'self'; frame-src https://www.youtube.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const operationController=new AbortController();
    res.once('close',()=>{if(!res.writableEnded)operationController.abort();});
    try {
      const address = getAddress ? getAddress() : server.address();
      const origin = publicOrigin || `http://127.0.0.1:${address.port}`;
      if (req.headers.host !== new URL(origin).host) throw new AppError('Open Right2Inv at its configured address.', 403);
      const url = new URL(req.url, origin);
      const path = url.pathname.replace(/^\/api\/merchant(?=\/)/, '/api');
      if(path==='/api/connections/shopify/callback'&&req.method==='GET')return await oauth.callback(req,res,{url,origin});
      if(path==='/api/shopify/webhooks'&&req.method==='POST'){
        let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>64000)throw new AppError('Webhook too large.',413);chunks.push(chunk);}
        const headers=Object.fromEntries(['x-shopify-hmac-sha256','x-shopify-topic','x-shopify-shop-domain','x-shopify-triggered-at'].filter(key=>typeof req.headers[key]==='string').map(key=>[key,req.headers[key]]));
        return json(res,await upstream('/functions/v1/merchant-token-billing?webhook=1',{method:'POST',body:Buffer.concat(chunks),headers:{...headers,'Content-Type':'application/json'}}));
      }
      if(/^\/api\/auth\/recovery\/(start|finish)$/.test(path))return await recovery.handle(req,res,{path,origin});
      if(path.startsWith('/api/auth/')&&persistentAuth)return await persistentAuth.handle(req,res,{path,origin});
      if (!/^\/api\/(?:preferences|shows|intake|organizer|workspaces|connections(?:\/shopify\/authorize)?|tokens(?:\/quote)?|items\/changes|connectors\/(?:shopify|whatnot)|marketplaces(?:\/(?:publication-preview|publish))?)$/.test(path) &&
          !/^\/api\/items(?:\/[0-9a-f-]{36}(?:\/(?:photos(?:\/[0-9a-f-]{36})?|research|location|seller-note|readiness|seo-preview|pricing-records(?:\/[0-9a-f-]{36})?))?)?$/i.test(path)) throw new AppError('Not found.',404);
      if (!path.startsWith('/api/')) {
        if (req.method !== 'GET') throw new AppError('Method not allowed.', 405);
        const names = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/app.css': ['app.css', 'text/css'] };
        if (!names[path]) throw new AppError('Not found.', 404);
        const [name, type] = names[path];
        const bytes = await readFile(join(assetRoot, name));
        res.writeHead(200, { 'Content-Type': `${type}; charset=utf-8` }); res.end(bytes); return;
      }
      if (req.headers.origin && req.headers.origin !== origin) throw new AppError('Request origin not allowed.', 403);
      if (req.headers['x-mayfaire'] !== '1') throw new AppError('Open the app to perform this action.', 403);
      if (path === '/api/login' && req.method === 'POST') {
        await restored;
        const body = await bodyOf(req, 10000);
        if (typeof body.email !== 'string' || typeof body.password !== 'string') throw new AppError('Enter your email and password.');
        const data = await upstream('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: body.email.trim(), password: body.password } });
        let memberRows;
        try { memberRows = await upstream(`/rest/v1/workspace_members?user_id=eq.${uuid(data.user.id)}&select=workspace_id,role&order=created_at.asc&limit=1`, { token: data.access_token }); }
        catch { memberRows = await upstream(`/rest/v1/workspace_members?user_id=eq.${uuid(data.user.id)}&select=workspace_id&order=created_at.asc&limit=1`, { token: data.access_token }); }
        if (!memberRows.length) throw new AppError('This account has no shared inventory workspace. Use the account from your existing app.', 403);
        const sid = randomBytes(32).toString('hex');
        const rememberUntil = body.remember === true ? Date.now() + 30 * 24 * 60 * 60 * 1000 : null;
        const oldSid = req.headers.cookie?.split(';').map(x => x.trim()).find(x => x.startsWith('right2inv_adventure_session='))?.split('=')[1];
        if (oldSid) sessions.delete(oldSid);
        sessions.set(sid, { accessToken: data.access_token, refreshToken: data.refresh_token,
          expiresAt: Date.now() + data.expires_in * 1000, workspaceId: memberRows[0].workspace_id,
          userId: data.user.id, email: data.user.email, role: memberRows[0].role || null, rememberUntil });
        try { await persistSessions(); }
        catch { sessions.delete(sid); throw new AppError('Could not save sign-in securely on this computer. Try again with “Stay signed in” unchecked.', 503); }
        return json(res, { email: data.user.email, userId: data.user.id, workspaceId: memberRows[0].workspace_id, role: memberRows[0].role || null }, 200,
          { 'Set-Cookie': cookie(sid, rememberUntil) });
      }
      const accountTokens=path==='/api/tokens'&&req.method==='GET';
      const s = await sessionFor(req,path!=='/api/workspaces'&&!accountTokens);
      if(path==='/api/workspaces'&&req.method==='POST'){
        const body=await bodyOf(req,1000);
        if(typeof body.name!=='string'||!body.name.trim()||body.name.length>120)throw new AppError('Enter a business name up to 120 characters.');
        return json(res,{workspaceId:await s.request('/rest/v1/rpc/merchant_create_workspace',{method:'POST',body:{p_name:body.name.trim()}})});
      }

      if (path !== '/api/logout'&&!accountTokens) s.role = await authoritativeRole(s);
      if(accountTokens&&req.headers['x-workspace-id']){try{s.role=await authoritativeRole({...s,workspaceId:uuid(req.headers['x-workspace-id'])});}catch(error){if(error.status!==403)throw error;}}
      if(path==='/api/connections/shopify/authorize'&&req.method==='POST'){
        const body=await bodyOf(req,1000);
        return json(res,await oauth.start({session:s,domain:body.domain,version:body.expected_version,origin,res}));
      }
      if(path==='/api/connections'&&['GET','POST'].includes(req.method)){
        const body=req.method==='GET'?{action:'list'}:await bodyOf(req,24000);
        // Server owns the workspace binding. Customer credentials never enter preferences.
        if(req.method==='POST'&&!['owner','admin'].includes(s.role))throw new AppError('Only business owners and admins can manage connections.',403);
        const result=await s.request('/functions/v1/store-connections',{method:'POST',body:{...body,workspace_id:s.workspaceId}});
        return json(res,{...result,...(req.method==='GET'?{shopifyOAuth:oauth.configured&&result.shopifyOAuthReady===true&&origin.startsWith('https:')}:{})});
      }
      if(path==='/api/tokens'&&req.method==='GET'){
        try{return json(res,{...await s.request('/rest/v1/rpc/merchant_token_status',{method:'POST',body:{}}),canBuy:['owner','admin'].includes(s.role)});}
        catch(error){if(error.status!==404)throw error;return json(res,{configured:false,enabled:false,canBuy:false,reason:'not_deployed'});}
      }
      if(path==='/api/tokens/quote'&&req.method==='POST'){const body=await bodyOf(req,1000);return json(res,await s.request('/rest/v1/rpc/merchant_token_quote',{method:'POST',body:{p_item_id:body.itemId===null?null:uuid(body.itemId)}}));}
      if(path==='/api/tokens'&&req.method==='POST'){const body=await bodyOf(req,1000);return json(res,await s.request('/functions/v1/merchant-token-billing',{method:'POST',body:{...body,workspace_id:s.workspaceId}}));}

      if (path === '/api/insight' && req.method === 'GET') {
        try { return json(res, await s.request('/rest/v1/rpc/right2inv_insight_status', {method:'POST',body:{p_workspace_id:s.workspaceId}})); }
        catch (error) { if (error.status === 404) throw new AppError('Written feedback is not deployed: the Insight database RPC is missing. Your unsent message stays here.', 503); throw error; }
      }
      if (path === '/api/insight/reports' && req.method === 'POST') {
        let report; try { report=feedbackReport(await bodyOf(req,12000)); } catch(e) { throw new AppError(e.message); }
        return json(res,await s.request('/rest/v1/rpc/right2inv_insight_submit',{method:'POST',body:{p_workspace_id:s.workspaceId,p_report:report}}));
      }
      if (path === '/api/insight/visibility' && req.method === 'PUT') {
        const body=await bodyOf(req,1000);
        if(typeof body.visible!=='boolean') throw new AppError('Choose whether to show Insight.');
        return json(res,await s.request('/rest/v1/rpc/right2inv_insight_visibility',{method:'POST',body:{p_workspace_id:s.workspaceId,p_visible:body.visible}}));
      }
      if (path === '/api/insight/inbox' && req.method === 'GET') { await requirePermission(s, 'feedback.read'); return json(res,await s.request('/rest/v1/rpc/right2inv_insight_inbox',{method:'POST',body:{p_workspace_id:s.workspaceId}})); }
      if (path === '/api/insight/review' && req.method === 'POST') {
        await requirePermission(s, 'feedback.review');
        const body=await bodyOf(req,1000);
        return json(res,await s.request('/rest/v1/rpc/right2inv_insight_review',{method:'POST',body:{p_workspace_id:s.workspaceId,p_report_id:uuid(body.id),p_status:body.status}}));
      }
      if (path === '/api/feedback' && req.method === 'POST') {
        const report = await bodyOf(req, 1000);
        if (!report || typeof report !== 'object' || !validFeedback(report)) throw new AppError('Choose valid feedback options.');
        await s.request('/rest/v1/rpc/right2inv_submit_feedback', {
          method: 'POST', body: { p_kind: report.kind, p_topic: report.topic, p_rating: report.rating, p_value_band: report.valueBand },
        });
        return json(res, { ok: true });
      }
      if (path === '/api/feedback/summary' && req.method === 'GET') {
        const credit = await s.request('/rest/v1/rpc/right2inv_credit_status', { method: 'POST', body: {} });
        if (credit.mode !== 'owner_unlimited') throw new AppError('Feedback totals are available to the owner.', 403);
        return json(res, { rows: await s.request('/rest/v1/rpc/right2inv_feedback_summary', { method: 'POST', body: {} }) });
      }
      if (path === '/api/adventure' && req.method === 'GET') {
        const data=await s.request('/rest/v1/rpc/right2inv_adventure_status', { method: 'POST', body: { p_workspace_id: s.workspaceId } });
        try { data.insight=await s.request('/rest/v1/rpc/right2inv_insight_status',{method:'POST',body:{p_workspace_id:s.workspaceId}}); }
        catch { data.insight=null; } // Core skills remain available during an additive rollout.
        return json(res,data);
      }
      if (path === '/api/adventure/settings' && req.method === 'PUT') {
        const value = adventureSettings(await bodyOf(req, 3000));
        return json(res, await s.request('/rest/v1/rpc/right2inv_adventure_settings', { method: 'POST', body: { p_workspace_id: s.workspaceId, p_settings: value } }));
      }
      if (path === '/api/adventure/backfill' && req.method === 'POST') {
        return json(res, await s.request('/rest/v1/rpc/right2inv_adventure_backfill', { method: 'POST', body: { p_workspace_id: s.workspaceId } }));
      }
      if (['/api/adventure/show', '/api/adventure/practice'].includes(path) && req.method === 'POST') {
        const body = await bodyOf(req, 3000);
        const report = { showId: body.showId, sessionId: body.sessionId, durationMs: body.durationMs, bytes: body.bytes };
        return json(res, await s.request('/rest/v1/rpc/right2inv_adventure_report', { method: 'POST', body: { p_workspace_id: s.workspaceId, p_kind: path.endsWith('/show') ? 'show' : 'practice', p_report: report } }));
      }
      if (path === '/api/credits' && req.method === 'GET') {
        await s.request('/rest/v1/rpc/right2inv_reconcile_owner_approvals', {
          method: 'POST', body: { p_workspace_id: s.workspaceId },
        });
        return json(res, await s.request('/rest/v1/rpc/right2inv_credit_status', { method: 'POST', body: {} }));
      }
      if (path === '/api/session' && req.method === 'GET') { const role = await authoritativeRole(s); return json(res, { email: s.email, userId: s.userId, workspaceId: s.workspaceId, role, permissions: permissionsFor(role), remembered: !!s.rememberUntil }); }
      if (path === '/api/logout' && req.method === 'POST') {
        sessions.delete(s.sid);
        await persistSessions();
        return json(res, { ok: true }, 200, { 'Set-Cookie': `right2inv_adventure_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secureCookie}` });
      }
      if (path === '/api/account-context' && req.method === 'GET') {
        const key = `${s.userId}:${s.workspaceId}`; const cached = contextCache.get(key);
        if (cached && cached.until > Date.now()) return json(res, cached.value);
        const value = await s.request('/functions/v1/account-context', { method: 'POST', body: { workspace_id: s.workspaceId } });
        if (contextCache.size > 100) contextCache.clear();
        contextCache.set(key, { value, until: Date.now() + 300000 }); return json(res, value);
      }
      if (path === '/api/branding/logo' && ['GET', 'POST'].includes(req.method)) {
        const body = req.method === 'POST' ? await bodyOf(req, 360000) : {};
        const names = { primary: 'business-logo', banner: 'business-banner', light: 'logo-light', dark: 'logo-dark' };
        const slot = body.slot || url.searchParams.get('slot') || 'primary';
        if (!Object.hasOwn(names, slot)) throw new AppError('Choose a valid branding image type.');
        const logoKey = `${s.workspaceId}/${s.userId}/${names[slot]}.png`;
        if (req.method === 'POST') {
          if (typeof body.data !== 'string' || !/^[a-zA-Z0-9+/]+={0,2}$/.test(body.data)) throw new AppError('Choose a valid PNG logo.');
          const bytes = Buffer.from(body.data, 'base64');
          if (bytes.length < 24 || bytes.length > 262144 || !bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) throw new AppError('Choose a PNG logo under 256 KB.');
          await s.request(`/storage/v1/object/business-logos/${logoKey}`, { method: 'POST', body: bytes, headers: { 'Content-Type': 'image/png', 'x-upsert': 'true' } });
        }
        const signed = await s.request(`/storage/v1/object/sign/business-logos/${logoKey}`, { method: 'POST', body: { expiresIn: 3600 } });
        const link = signed.signedURL || signed.signedUrl;
        const target = link ? new URL(link.startsWith('/object/') ? `/storage/v1${link}` : link, config.url) : null;
        if (!target || target.origin !== new URL(config.url).origin) throw new AppError('Could not load your business logo.', 502);
        return json(res, { logoKey, url: target.href });
      }
      if(path==='/api/studio/layout' && ['GET','PUT'].includes(req.method)){
        const query=scoped('studio_overlay_layouts',s,'select=workspace_id,config,updated_at&limit=1');
        if(req.method==='GET'){
          const rows=await s.request(query);
          return json(res,{config:rows[0]?.config||null,updatedAt:rows[0]?.updated_at||null});
        }
        const request=await bodyOf(req,100000);
        if(!request?.config||typeof request.config!=='object'||request.config.layout?.version!==1)throw new AppError('Invalid Studio canvas.');
        const {sanitizeLayout}=await import('../../dist/merchant/studio-layout.js');
        const brand=['fire','finds','plain'].includes(request.config.brand)?request.config.brand:'finds';
        const config={layout:sanitizeLayout(request.config.layout),brand};
        const record={workspace_id:s.workspaceId,config,updated_by:s.userId,updated_at:new Date().toISOString()};
        const existing=await s.request(query);
        const rows=existing.length?await s.request(scoped('studio_overlay_layouts',s,'select=config,updated_at'),{
          method:'PATCH',body:{config,updated_by:s.userId,updated_at:record.updated_at},headers:{Prefer:'return=representation'}
        }):await s.request('/rest/v1/studio_overlay_layouts?on_conflict=workspace_id&select=config,updated_at',{
          method:'POST',body:record,headers:{Prefer:'resolution=merge-duplicates,return=representation'}
        });
        if(!rows?.length)throw new AppError('Studio layout was not saved.',409);
        return json(res,{config:rows[0].config,updatedAt:rows[0].updated_at});
      }
      if(path==='/api/studio/investigations' && ['GET','POST','PUT','DELETE'].includes(req.method)){
        const pathBase=scoped('studio_investigations',s,'select=id,title,item_type,is_template,sort_order,episode,updated_at,created_at,created_by&order=sort_order.asc,updated_at.desc&limit=250');
        if(req.method==='GET')return json(res,{records:await s.request(pathBase)});
        const data=await bodyOf(req,160000);
        if(req.method==='DELETE'){
          const id=uuid(data.id);
          await s.request(scoped('studio_investigations',s,`id=eq.${id}`),{method:'DELETE'});
          return json(res,{ok:true});
        }
        const title=typeof data.title==='string'?data.title.trim().slice(0,150):'';
        if(!title)throw new AppError('Name the investigation or template.');
        const allowedTypes=['ring','necklace','bracelet','brooch','loose-stone','other'];
        if(!allowedTypes.includes(data.itemType))throw new AppError('Choose a valid jewelry type.');
        if(typeof data.episode!=='object'||!data.episode||Array.isArray(data.episode)||data.episode.schemaVersion!==1)throw new AppError('Invalid investigation draft.');
        const size=Buffer.byteLength(JSON.stringify(data.episode));
        if(size>110000)throw new AppError('Investigation is too large. Shorten the notes.');
        const values={title,item_type:data.itemType,is_template:data.isTemplate===true,sort_order:Number.isSafeInteger(data.sortOrder)&&Math.abs(data.sortOrder)<1000000?data.sortOrder:0,episode:data.episode,updated_at:new Date().toISOString()};
        if(req.method==='POST'){
          const inserted=await s.request('/rest/v1/studio_investigations',{method:'POST',body:{...values,workspace_id:s.workspaceId,created_by:s.userId},headers:{Prefer:'return=representation'}});
          return json(res,{record:inserted[0]},201);
        }
        const id=uuid(data.id);
        const updated=await s.request(scoped('studio_investigations',s,`id=eq.${id}`),{method:'PATCH',body:values,headers:{Prefer:'return=representation'}});
        if(!updated.length)throw new AppError('Investigation not found or access changed.',404);
        return json(res,{record:updated[0]});
      }
      if(path==='/api/shows' && ['GET','PUT'].includes(req.method)) {
        if(req.method==='GET'){
          const [personal,company]=await Promise.all([
            s.request(scoped('mayfaire_preferences',s,`user_id=eq.${s.userId}&select=preferences,shows_version&limit=1`)),
            s.request(scoped('workspace_preferences',s,'select=preferences&limit=1')),
          ]);
          const inherited=company[0]?.preferences?.shows||{},own=personal[0]?.preferences?.shows;
          return json(res,{shows:showPreferences(own?{...inherited,...own}:inherited),version:personal[0]?.shows_version??0});
        }
        const body=await bodyOf(req,120000);
        if(!Number.isSafeInteger(body.version)||body.version<0||!body.shows||typeof body.shows!=='object'||Array.isArray(body.shows))throw new AppError('Reload Shows before saving.');
        for(const show of body.shows.preparations?.sessions||[])if(localSchedule(show.date,show.time).status==='invalid'||show.time&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(show.time))throw new AppError('Use a valid local show date and time.');
        const shows=showPreferences(body.shows);
        for(const show of shows.preparations.sessions)if(localSchedule(show.date,show.time).status==='invalid')throw new AppError('Use a valid local show date and time.');
        return json(res,await s.request('/rest/v1/rpc/merchant_save_shows',{method:'POST',body:{p_workspace_id:s.workspaceId,p_expected_version:body.version,p_shows:shows,p_request_id:uuid(body.requestId)}}));
      }
      if (path === '/api/preferences' && ['GET', 'PUT'].includes(req.method)) {
        if (req.method === 'GET') {
          const [rows, company] = await Promise.all([
            s.request(scoped('mayfaire_preferences',s,`user_id=eq.${s.userId}&select=preferences&limit=1`)),
            s.request(scoped('workspace_preferences',s,'select=preferences&limit=1')),
          ]);
          function merge(base, override) {
            if (!override || typeof override !== 'object' || Array.isArray(override)) return override;
            return Object.fromEntries([...new Set([...Object.keys(base || {}), ...Object.keys(override)])]
              .filter(key => !['__proto__','prototype','constructor'].includes(key))
              .map(key => [key, Object.hasOwn(override,key) ? merge(base?.[key],override[key]) : base[key]]));
          }
          return json(res, { preferences: preferences(merge(company[0]?.preferences || {}, rows[0]?.preferences || {})) });
        }
        const raw=await bodyOf(req,120000);
        for(const session of raw.shows?.preparations?.sessions||[]) if(localSchedule(session.date,session.time).status==='invalid')throw new AppError('Use a valid local show date and time. This date/time may not exist during a clock change.');
        const saved=await s.request('/rest/v1/rpc/merchant_save_preferences',{method:'POST',body:{p_workspace_id:s.workspaceId,p_preferences:preferences(raw)}});
        return json(res, { preferences: preferences(saved) });
      }
      if (path === '/api/ai-usage' && req.method === 'GET') {
        const since = url.searchParams.get('since'); if (!since || !Number.isFinite(Date.parse(since))) throw new AppError('Choose a valid usage date.');
        const normalized = new Date(since).toISOString(), key = `${s.workspaceId}:${s.userId}:${normalized}`, cached = usageCache.get(key);
        if (cached && cached.until > Date.now()) return json(res, cached.value);
        const rows = await s.request(scoped('ai_usage_events', s, `requested_by=eq.${s.userId}&created_at=gte.${encodeURIComponent(normalized)}&select=response_id,input_tokens,output_tokens,web_search_calls,estimated_cost_usd&order=created_at.desc&limit=1000`));
        const value = { requests: rows.length, estimatedUsd: rows.reduce((sum, r) => sum + Number(r.estimated_cost_usd || 0), 0), unknownCostRequests: rows.filter(r => r.estimated_cost_usd == null).length, searchCalls: rows.reduce((sum, r) => sum + Number(r.web_search_calls || 0), 0), inputTokens: rows.reduce((sum, r) => sum + Number(r.input_tokens || 0), 0), outputTokens: rows.reduce((sum, r) => sum + Number(r.output_tokens || 0), 0), partial: rows.length === 1000 };
        if (usageCache.size > 100) usageCache.clear(); usageCache.set(key, { value, until: Date.now() + 8000 }); return json(res, value);
      }
      if (path === '/api/show-pause-online' && req.method === 'POST') {
        const { itemId } = await bodyOf(req, 1000);
        const item = await itemFor(s, itemId);
        if (item.status !== 'published') throw new AppError('Choose a published Shopify item.', 409);
        return json(res, await s.request('/functions/v1/sales-channels', {
          method: 'POST', body: { item_id: item.id, action: 'pause_online_store' },
        }));
      }
      if (path === '/api/marketplaces' && req.method === 'GET') {
        const context=await marketplaceContext(s);
        await authoritativeRole(s);
        return json(res,{settings:context.settings,connectors:marketplace.definitions().map(adapter=>({...adapter,connection:context.connections.find(c=>c.provider===adapter.id)||null,enabled:context.settings.enabled[adapter.id]!==false}))});
      }
      if (['/api/marketplaces/publication-preview','/api/marketplaces/publish'].includes(path)) {
        if(req.method!=='POST')throw new AppError('Use POST.',405);
        const body=await bodyOf(req,45000);
        const input={item_id:uuid(body.item_id),expected_version:body.expected_version};
        if(!Number.isSafeInteger(input.expected_version)||input.expected_version<1)throw new AppError('Refresh the item version.');
        if(path.endsWith('/publish')){
          if(typeof body.expected_plan!=='string'||body.expected_plan.length>40000)throw new AppError('Check the publication plan before approving.');
          const result=await marketplace.publish(s,{...input,expected_plan:body.expected_plan},{signal:operationController.signal});
          try{const latest=await itemFor(s,input.item_id);if(latest.status==='published')result.item=latest;}catch{/* Keep confirmed provider success if a follow-up read is unavailable. */}
          return json(res,result);
        }
        return json(res,await marketplace.preview(s,input,{signal:operationController.signal}));
      }
      if (path === '/api/connectors/whatnot') {
        if(req.method==='GET')return json(res,{tools:await whatnot.tools(s)});
        if(req.method!=='POST')throw new AppError('Use POST.',405);
        const body=await bodyOf(req,6000),result=await whatnot.invoke(s,body.operation,body.input,{signal:operationController.signal});
        return json(res,result.ok?result.data:{error:result.error},result.ok?200:result.status);
      }
      if (path === '/api/connectors/shopify') {
        if (req.method === 'GET') return json(res,{tools:await shopify.tools(s)});
        if (req.method !== 'POST') throw new AppError('Use POST.',405);
        const body=await bodyOf(req,45000);
        const result=await shopify.invoke(s,body.operation,body.input,{signal:operationController.signal});
        return json(res,result.ok?result.data:{error:result.error},result.ok?200:result.status);
      }
      if (path === '/api/shopify-inventory' && req.method === 'POST') {
        const body = await bodyOf(req, 45000);
        const result = await s.request('/functions/v1/shopify-inventory', { method: 'POST', body: { ...body, workspace_id: s.workspaceId } });
        return json(res, result);
      }
      if (path === '/api/organizer' && req.method === 'GET') {
        const offset = Number(url.searchParams.get('offset') || 0); if (!Number.isSafeInteger(offset) || offset < 0) throw new AppError('Invalid page.');
        const rows = await s.request(scoped('inventory_items', s, `select=*&status=neq.archived&order=created_at.desc,id.asc&limit=51&offset=${offset}`));
        const page=rows.slice(0,50);
        if(page.length){
          const mappings=await s.request(scoped('shopify_product_mappings',s,`item_id=in.(${page.map(i=>i.id).join(',')})&select=item_id,shopify_product_gid,shopify_variant_gid`));
          for(const row of page){const link=mappings.find(m=>m.item_id===row.id);if(link)Object.assign(row,link);}
        }
        return json(res, { items: page, hasMore: rows.length>50, warnings: [] });
      }
      if(path==='/api/items/changes'&&req.method==='POST'){
        const body=await bodyOf(req,10000);if(!Array.isArray(body.ids)||!body.ids.length||body.ids.length>50)throw new AppError('Choose up to 50 inventory items.');
        const ids=[...new Set(body.ids.map(uuid))];const items=await s.request(scoped('inventory_items',s,`select=*,research_results(field_name,confidence,created_at)&id=in.(${ids.join(',')})`));
        const mappings=items.length?await s.request(scoped('shopify_product_mappings',s,`item_id=in.(${ids.join(',')})&select=item_id,shopify_product_gid,shopify_variant_gid`)):[];
        return json(res,{items:items.map(item=>({...item,...mappings.find(row=>row.item_id===item.id)})),missing:ids.filter(id=>!items.some(item=>item.id===id))});
      }
      if (path === '/api/items' && req.method === 'GET') {
        const published = url.searchParams.get('view') === 'inventory';
        const offset = Number(url.searchParams.get('offset') || 0);
        if (!Number.isSafeInteger(offset) || offset < 0) throw new AppError('Invalid page.');
        const researchColumns=published?'field_name,suggested_value,rationale,confidence,created_at':'field_name,confidence,created_at';
        const query = `select=*,inventory_photos(id,storage_key,sort_order,upload_status,removed_at),research_results(${researchColumns})&status=${published ? 'eq.published' : 'not.in.(published,archived)'}&order=created_at.desc,id.asc&limit=50&offset=${offset}`;
        const rows = await s.request(scoped('inventory_items', s, query));
        if(rows.length){const mappings=await s.request(scoped('shopify_product_mappings',s,`item_id=in.(${rows.map(i=>i.id).join(',')})&select=item_id,shopify_product_gid,shopify_variant_gid`));for(const row of rows){const link=mappings.find(m=>m.item_id===row.id);if(link)Object.assign(row,link);}}
        const recent = published ? [] : await s.request(scoped('inventory_items', s, `${query.split('&status=')[0]}&status=neq.archived&order=created_at.desc,id.desc&limit=1`));
        return json(res, { items: rows, lastSent: recent[0] || null, hasMore: rows.length === 50, offset: offset + rows.length });
      }
      if (path === '/api/intake' && req.method === 'POST') {
        const body = await bodyOf(req, 30000); const id = uuid(body.id); const values = intakeValues(body);
        return json(res, await withItemLock(s, id, async () => {
          const existing = await s.request(scoped('inventory_items', s, `id=eq.${id}&select=*`));
          if (existing.length) {
            const order=existing[0].inspection_results?.photo_order;
            if(body.photoOrderRequestId && order?.requestId===body.photoOrderRequestId && existing[0].version===order.version) return {item:existing[0],resumed:true};
            if(body.photoOrderRequestId && order?.requestId===body.photoOrderRequestId && existing[0].version>order.version) {
              const jobs=await s.request(scoped('research_jobs',s,`item_id=eq.${id}&idempotency_key=eq.ai-research:${id}:${order.version}&select=status&limit=1`));
              if(jobs.some(job=>['queued','running','succeeded'].includes(job.status)))return {item:existing[0],alreadySent:true};
            }
            if (body.existingItem) {
              const item = existing[0];
              if (!['ready_for_review', 'attention'].includes(item.status)) throw new AppError('This item cannot return while researching, approved, published or archived.', 409);
              if (body.version !== item.version) throw new AppError('This item changed since it was returned. Your work is kept; reopen the latest item before resending.', 409);
              // Preserve listing/research data and observations that intake does not edit.
              const { listing_title, ...facts } = values;
              const observations = { ...item.inspection_results, ...values.inspection_results,
                weight_g: values.inspection_results.weight_g || '', magnet: body.magnet || '', size: body.size || '', condition_notes: body.notes || '',
                pricing_details: values.inspection_results.pricing_details || {} };
              const repriced = reviewValues({}, {...item,...facts,inspection_results:observations});
              return { item: await updateItem(s, item, { ...facts, approved_price_minor:repriced.approved_price_minor, inspection_results:repriced.inspection_results }) };
            }
            if (!['queued', 'attention'].includes(existing[0].status)) return { item: existing[0], alreadySent: true };
            return { item: await updateItem(s, existing[0], values) };
          }
          const rows = await s.request('/rest/v1/inventory_items', { method: 'POST',
            body: { id, workspace_id: s.workspaceId, status: 'queued', currency_code: 'USD',
              sku: `MF-${id.replaceAll('-', '').toUpperCase()}`, ...values }, headers: { Prefer: 'return=representation' } });
          return { item: rows[0] };
        }));
      }
      const match = path.match(/^\/api\/items\/([^/]+)(?:\/(photos|research|publish|quick-action|location|pricing-records|seller-note|auction-plan|readiness|duplicate|seo-preview))?(?:\/([^/]+))?$/);
      if (!match) throw new AppError('Not found.', 404);
      const id = uuid(match[1]); const action = match[2];
      if(action==='seo-preview'&&req.method==='POST'){
        const body=await bodyOf(req,50000),item=await itemFor(s,id);
        if(body.version!==item.version)throw new AppError('This item changed. Reopen it before previewing SEO.',409);
        const reviewed={...item,...reviewValues(body.review??{},item)},listing=publicListing(reviewed);
        return json(res,{itemId:id,version:item.version,seo:productSEO({...listing,descriptionSuffix:listingDisclaimer}),evidenceChanges:listing.changes,readOnly:true});
      }
      if (action === 'pricing-records' && req.method === 'GET') {
        const item = await itemFor(s,id);
        const fields = 'id,event_type,source_key,item_version,actor_user_id,research_job_id,research_attempt,snapshot,captured_at,capture_version';
        if (match[3]) {
          const rows = await s.request(scoped('item_pricing_records',s,`item_id=eq.${id}&id=eq.${uuid(match[3])}&select=*`));
          if(!rows.length) throw new AppError('This pricing record was not found.',404);
          return json(res,{record:rows[0]});
        }
        const offset=Number(url.searchParams.get('offset')||0);
        if(!Number.isSafeInteger(offset)||offset<0) throw new AppError('Invalid pricing-record page.');
        const warnings=[];
        const [records,approval,research,outcomes,usage] = await Promise.all([
          s.request(scoped('item_pricing_records',s,`item_id=eq.${id}&select=${fields}&order=item_version.desc,captured_at.desc,id.desc&limit=50&offset=${offset}`)),
          s.request(scoped('item_pricing_records',s,`item_id=eq.${id}&event_type=eq.published&select=${fields}&order=item_version.desc,captured_at.desc,id.desc&limit=1`)),
          s.request(scoped('item_pricing_records',s,`item_id=eq.${id}&event_type=eq.research_completed&select=${fields}&order=item_version.desc,captured_at.desc,id.desc&limit=1`)),
          s.request(scoped('sale_outcomes',s,`item_id=eq.${id}&select=id,source,sale_kind,status,quantity,currency_code,sale_total_minor,refund_total_minor,fee_basis,sold_at&order=sold_at.desc&limit=501`)).catch(()=>{warnings.push('Sale outcomes are unavailable.');return null;}),
          s.request(scoped('ai_usage_events',s,`item_id=eq.${id}&select=estimated_cost_usd&limit=1000`)).catch(()=>{warnings.push('Research usage is unavailable.');return null;}),
        ]);
        if(outcomes?.length>500)warnings.push('Sales total covers the latest 500 recorded lines only.');
        return json(res,{records,hasMore:records.length===50,approval:approval[0]||null,research:research[0]||null,
          outcomes:outcomes?.slice(0,500)||[],currency:item.currency_code || 'USD',warnings,
          usage:usage ? {requests:usage.length,estimatedUsd:usage.reduce((sum,row)=>sum+Number(row.estimated_cost_usd || 0),0),unknown:usage.some(row=>row.estimated_cost_usd==null),partial:usage.length===1000} : null});
      }
      if (action === 'auction-plan' && req.method === 'PATCH') {
        const body=await bodyOf(req,10000);
        return json(res,await withItemLock(s,id,async()=>{
          const item=await itemFor(s,id);
          if(body.version!==item.version)throw new AppError('This item changed. Refresh before saving auction choices.',409);
          if(item.status!=='published')throw new AppError('Approve and publish the item before recording linked auction choices.',409);
          const channels=await s.request('/functions/v1/sales-channels',{method:'POST',body:{item_id:id}});
          if(channels.channels?.find(c=>c.key==='whatnot')?.status!=='published_to_channel')throw new AppError('Shopify has not confirmed this item on the Whatnot channel.',409);
          const start=money(body.startPrice,'Auction start');
          if(start<=Number(item.intake_cost_minor)||start>Number(item.approved_price_minor))throw new AppError('Use an auction start above purchase cost and no higher than the listing price.');
          const plan=readSalesPlan(item);
          const observations={...item.inspection_results,sales_plan:JSON.stringify(normalizeSalesPlan({...plan,destinations:[...new Set([...plan.destinations,'whatnot'])],whatnotAuctionPriceMinor:start,whatnotBinPriceMinor:item.approved_price_minor})),auction_pricing:{mode:'manual',rules:auctionRules(item.inspection_results?.auction_pricing?.rules)}};
          return {item:await updateItem(s,item,{inspection_results:observations}),planningOnly:true};
        }));
      }
      if(action==='duplicate'&&req.method==='POST') {
        const body=await bodyOf(req,10000);const canonicalId=uuid(body.canonicalId);if(canonicalId===id)throw new AppError('Choose a different retained item.');
        return json(res,await withItemLock(s,id,async()=>{const item=await itemFor(s,id),canonical=await itemFor(s,canonicalId);
          if(item.version!==body.version)throw new AppError('This item changed. Refresh before resolving the duplicate.',409);
          if(ACTIVE.includes(item.status)||['archived'].includes(item.status)||canonical.status==='archived')throw new AppError('Choose inactive duplicate inventory and an existing retained item.',409);
          const mappings=await s.request(scoped('shopify_product_mappings',s,`item_id=eq.${id}&select=shopify_variant_gid`));
          if(mappings[0]?.shopify_variant_gid){try{await shopify.invoke(s,'get',{variantId:mappings[0].shopify_variant_gid});throw new AppError('This duplicate still has a Shopify listing. Resolve that live listing before archiving the app record.',409);}catch(e){if(e.status!==404)throw e;}}
          return {item:await updateItem(s,item,{status:'archived',inspection_results:{...item.inspection_results,duplicate_of:canonicalId,duplicate_reason:'Seller confirmed this is the same physical piece; photos and history retained.'}}),canonicalId};
        }));
      }
      if(action==='readiness'&&req.method==='PATCH') {
        const body=await bodyOf(req,10000);
        return json(res,await withItemLock(s,id,async()=>{
          const item=await itemFor(s,id);
          if(body.version!==item.version)throw new AppError('This item changed. Refresh before saving.',409);
          if(ACTIVE.includes(item.status)||item.status==='archived')throw new AppError('Wait for research to finish before editing.',409);
          const observations={...item.inspection_results},values={};
          if(body.localListing!==undefined){const l=body.localListing;if(!l||typeof l.title!=='string'||!l.title.trim()||l.title.length>300||typeof l.description!=='string'||l.description.length>5000)throw new AppError('Use a valid corrected title and description.');
            if(item.status==='published'){const mappings=await s.request(scoped('shopify_product_mappings',s,`item_id=eq.${id}&select=shopify_variant_gid`));if(mappings[0]?.shopify_variant_gid){try{await shopify.invoke(s,'get',{variantId:mappings[0].shopify_variant_gid});throw new AppError('Edit this live listing through Shopify inventory.',409);}catch(e){if(e.status!==404)throw e;}}}
            values.listing_title=l.title.trim();values.description=l.description.trim();}
          if(body.reviewPrice!==undefined){if(item.status==='published')throw new AppError('Edit the live price through Shopify inventory.',409);values.approved_price_minor=money(body.reviewPrice,'Review price');}
          if(body.condition!==undefined){if(typeof body.condition!=='string'||!body.condition.trim()||body.condition.length>100)throw new AppError('Use a concise condition.');values.condition=body.condition.trim();}
          if(body.clearUnconfirmedBrand===true)values.brand=null;
          if(body.pricingDetails!==undefined){if(!body.pricingDetails||typeof body.pricingDetails!=='object'||Array.isArray(body.pricingDetails))throw new AppError('Use valid structured item facts.');observations.pricing_details={...observations.pricing_details,...pricingDetails({itemType:'other',typeDetails:{other:body.pricingDetails}})};}
          if(body.listingAudit!==undefined){const a=body.listingAudit;if(!a||!['checked','review'].includes(a.status)||typeof a.summary!=='string'||a.summary.length>1000)throw new AppError('Use a concise audit result.');observations.listing_audit={status:a.status,summary:a.summary,checked_at:new Date().toISOString()};}
          if(body.includeWhatnot!==undefined){if(body.includeWhatnot!==true)throw new AppError('Choose a valid Whatnot selection.');const plan=readSalesPlan(item);observations.sales_plan=JSON.stringify(normalizeSalesPlan({...plan,destinations:[...new Set([...plan.destinations,'whatnot'])]}));}
          if(body.confirmedMaker!==undefined){const confirmed=body.confirmedMaker===null?null:makerConfirmation(body.confirmedMaker);if(body.confirmedMaker!==null&&!confirmed)throw new AppError('Record the maker name, evidence method and a supporting note.');observations.confirmed_maker=confirmed;}
          if(body.weight!==undefined){let weight;try{weight=weightToGrams(body.weight);}catch(e){throw new AppError(e.message);}if(!weight)throw new AppError('Provide the measured weight before saving.');observations.weight_g=weight;values.weight_grams=Number(weight);}
          if(body.location!==undefined){if(typeof body.location!=='string'||body.location.trim().length>120)throw new AppError('Use a storage location name up to 120 characters.');values.location_bin=body.location.trim();}
          if(body.size!==undefined){if(typeof body.size!=='string'||body.size.length>100)throw new AppError('Use a size up to 100 characters.');observations.size=body.size.trim();}
          if(body.notes!==undefined){if(typeof body.notes!=='string'||body.notes.length>5000)throw new AppError('Use notes up to 5,000 characters.');observations.condition_notes=body.notes.trim();}
          if(body.cost!==undefined)values.intake_cost_minor=money(body.cost,'Purchase cost');
          if(item.status!=='published' && (observations.selling_price?.mode==='auto' || observations.auction_pricing?.mode==='auto')) {
            const repriced=reviewValues({}, {...item,...values,inspection_results:observations});
            values.approved_price_minor=repriced.approved_price_minor; Object.assign(observations,repriced.inspection_results);
          }
          return {item:await updateItem(s,item,{...values,inspection_results:observations})};
        }));
      }
      if (action === 'seller-note' && req.method === 'PATCH') {
        const body=await bodyOf(req,10000);
        if(typeof body.note!=='string'||!body.note.trim()||body.note.length>1500)throw new AppError('Enter a seller note up to 1,500 characters.');
        return json(res,await withItemLock(s,id,async()=>{
          const item=await itemFor(s,id);if(body.version!==item.version)throw new AppError('This item changed. Refresh before recording the note.',409);
          if(ACTIVE.includes(item.status)||item.status==='archived')throw new AppError('Wait for research to finish before recording the correction.',409);
          const observations={...item.inspection_results},old=String(observations.condition_notes||'');
          const note=body.note.trim();observations.condition_notes=old.includes(note)?old:[old,note].filter(Boolean).join('\n');
          if(observations.condition_notes.length>5000)throw new AppError('Seller notes are full. Shorten the existing notes first.');
          if(body.estimatedWeight!==undefined){const text=String(body.estimatedWeight);if(!/^\d+(?:\.\d{1,3})?$/.test(text)||Number(text)<=0||Number(text)>1000000)throw new AppError('Enter a positive estimated weight in grams.');observations.estimated_weight_g=text;}
          return {item:await updateItem(s,item,{inspection_results:observations})};
        }));
      }
      if (action === 'location' && req.method === 'PATCH') {
        const body = await bodyOf(req, 10000);
        if (typeof body.location !== 'string' || body.location.trim().length > 120) throw new AppError('Use a storage location name up to 120 characters.');
        return json(res, await withItemLock(s, id, async () => {
          const item = await itemFor(s, id); if (body.version !== item.version) throw new AppError('This item changed. Refresh inventory before moving it.', 409);
          if (ACTIVE.includes(item.status) && item.status !== 'queued') throw new AppError('Wait for AI to finish before changing this item’s location.', 409);
          if (item.status === 'archived') throw new AppError('Archived items cannot be moved.', 409);
          return { item: await updateItem(s, item, { location_bin: body.location.trim() }) };
        }));
      }
      if (action === 'quick-action' && req.method === 'POST') {
        const body = await bodyOf(req, 50000);
        if (!['save','publish', 'research'].includes(body.action)) throw new AppError('Choose save, approve or send back to AI.');
        return json(res, await withItemLock(s, id, async () => {
          const item = await itemFor(s, id);
          if (item.status === 'published' && body.action === 'publish') return { status: 'published', already_published: true };
          if (body.version !== item.version) throw new AppError('This item changed. Refresh the queue before approving; your edits are still here.', 409);
          if (!['ready_for_review', 'attention'].includes(item.status)) throw new AppError('Wait for AI to finish before reviewing this item.', 409);
          const values = reviewValues({title:body.title,description:body.description,condition:body.condition,weight:body.weight,price: body.price, priceAutomatic:body.priceAutomatic, size: body.size, feedback: body.feedback, observations: body.observations, auctionRules: body.auctionRules }, item);
          if(body.quantity!==undefined){const quantity=Number(body.quantity);if(!Number.isSafeInteger(quantity)||quantity<1||quantity>1000000)throw new AppError('Quantity must be a whole number from 1 to 1,000,000.');values.quantity=quantity;}
          if (body.action === 'publish') validatePublish({ ...item, ...values }, (await photosFor(s, id)).length);
          const saved = await updateItem(s, item, values);
          if(body.action==='save')return {status:saved.status,item:saved};
          let result;
          try { result = body.action === 'publish' ? await publishReviewed(s, saved) : await sendResearch(s, saved); }
          catch (error) { error.version = (await itemFor(s, id)).version; throw error; }
          return { ...result, item: { ...saved, status: body.action === 'publish' ? 'published' : 'researching' } };
        }));
      }
      if (!action && req.method === 'GET') {
        const item = await itemFor(s, id);
        const [photos, research, jobs] = await Promise.all([
          photosFor(s, id),
          s.request(scoped('research_results', s, `item_id=eq.${id}&select=*,research_sources:research_sources!research_sources_workspace_id_research_result_id_fkey(*)&order=created_at.desc`)),
          s.request(scoped('research_jobs', s, `item_id=eq.${id}&select=status,last_error_message,queued_at&order=queued_at.desc&limit=1`)),
        ]);
        const signed = photos.map(photo => ({ ...photo, url: null }));
        const savedLinks=await s.request(scoped('shopify_product_mappings',s,`item_id=eq.${id}&select=shopify_product_gid,shopify_variant_gid`));if(savedLinks[0])Object.assign(item,savedLinks[0]);
        const channels = { channels: [] };
        return json(res, { item, photos: signed, research, job: jobs[0] ?? null, sales: readSalesPlan(item), channelStatus: channels,seo:productSEO({...publicListing(item),descriptionSuffix:listingDisclaimer}),seoVersion:item.version });
      }
      if (!action && req.method === 'PATCH') {
        const body = await bodyOf(req, 50000);
        return json(res, await withItemLock(s, id, async () => {
          const item = await itemFor(s, id);
          if (ACTIVE.includes(item.status) || ['published', 'draft', 'archived'].includes(item.status)) throw new AppError('This item cannot be edited at its current stage.', 409);
          if (body.version !== item.version) throw new AppError('This item changed. Reopen it before saving; your edits have been kept.', 409);
          return { item: await updateItem(s, item, reviewValues(body, item)) };
        }));
      }
      if (action === 'photos' && req.method === 'PUT') {
        const photoId = uuid(match[3]); const body = await bodyOf(req); const photo = validatePhoto(body);
        return json(res, await withItemLock(s, id, async () => {
          const item = await itemFor(s, id);
          if (!['queued', 'attention', 'ready_for_review'].includes(item.status)) throw new AppError('Photos cannot be changed after this item was sent to AI.', 409);
          if (body.version !== undefined && body.version !== item.version) throw new AppError('This item changed before the upload. Reopen it before retrying.', 409);
          const photos = await photosFor(s, id);
          const ownership = await s.request(scoped('inventory_photos', s, `id=eq.${photoId}&select=id,item_id`));
          if (ownership.some(p => p.id === photoId && p.item_id !== id)) throw new AppError('This photo belongs to another item.', 409);
          const previous = photos.find(p => p.id === photoId);
          if (!previous && photos.length >= 10) throw new AppError('This item already has ten photos.', 409);
          if (previous) return { ok: true, alreadyUploaded: true };
          if (photo.order !== photos.length) throw new AppError('Photos changed during upload. Refresh before adding this photo.', 409);
          const base = `${s.workspaceId}/${id}/${photoId}`;
          const uploads = [['original.jpg', photo.original], ...(photo.ai ? [['ai.jpg', photo.ai]] : [])];
          for (const [filename, bytes] of uploads) {
            await s.request(`/storage/v1/object/inventory-originals/${base}/${filename}`, { method: 'POST', body: bytes,
              headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' } });
          }
          await s.request('/rest/v1/inventory_photos?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: {
            id: photoId, workspace_id: s.workspaceId, item_id: id, storage_key: `${base}/original.jpg`, ai_storage_key: photo.ai ? `${base}/ai.jpg` : null,
            original_filename: `product-${photo.order + 1}.jpg`, mime_type: 'image/jpeg', byte_size: photo.original.length, sort_order: photo.order, upload_status: 'uploaded',
          } });
          return { ok: true };
        }));
      }
      if (action === 'photos' && req.method === 'PATCH') {
        const body = await bodyOf(req, 5000);
        return json(res, await withItemLock(s, id, async () => {
          const item = await itemFor(s, id);
          if (!['queued','attention','ready_for_review'].includes(item.status)) throw new AppError('Wait for research to finish before choosing photos.',409);
          const receipt=item.inspection_results?.photo_order;
          const retry=body.requestId && receipt?.requestId===body.requestId && item.version===receipt.version && JSON.stringify(receipt.ids)===JSON.stringify(body.ids);
          if (body.version !== item.version && !retry) throw new AppError('This item changed. Reopen it before choosing photos.',409);
          const photos = await photosFor(s,id);
          const ids = Array.isArray(body.ids) ? body.ids.map(uuid) : [];
          if (ids.length !== photos.length || new Set(ids).size !== ids.length || ids.some(id => !photos.some(p => p.id === id))) throw new AppError('Photo selection changed. Refresh and choose again.',409);
          const version=await s.request('/rest/v1/rpc/right2inv_reorder_photos',{method:'POST',body:{p_workspace_id:s.workspaceId,p_item_id:id,p_version:body.version,p_photo_ids:ids,p_request_id:uuid(body.requestId||randomUUID())}});
          return { ok: true, version };
        }));
      }
      if (action === 'research' && req.method === 'POST') {
        await bodyOf(req, 10000);
        return json(res, await withItemLock(s, id, async () => {
          const item = await itemFor(s, id);
          return sendResearch(s, item);
        }), 202);
      }
      if (action === 'publish' && req.method === 'POST') {
        const body = await bodyOf(req, 10000);
        return json(res, await withItemLock(s, id, async () => {
          const item = await itemFor(s, id);
          if (item.status === 'published') return { status: 'published', already_published: true };
          if (body.version !== item.version) throw new AppError('The item changed before approval. Reopen it and review the latest result.', 409);
          return publishReviewed(s, item);
        }));
      }
      throw new AppError('Method not allowed.', 405);
    } catch (error) {
      if (!res.headersSent) json(res, { error: error instanceof AppError || error instanceof SalesPlanError ? error.message : 'The request could not finish. Please retry.', ...(Number.isSafeInteger(error.version) ? { version: error.version } : {}) }, error.status || 500);
      else res.end();
    }
  });
  server.once('close',()=>{oauth.dispose();recovery.dispose();});
  server.requestTimeout = 150000;
  return server;
}
