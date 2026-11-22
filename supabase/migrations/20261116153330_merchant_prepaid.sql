-- Unapplied migration. No checkout or charging is enabled by installing this schema.
create schema billing_private;
revoke all on schema billing_private from public,anon,authenticated;
grant usage on schema billing_private to service_role;
create table billing_private.settings(id boolean primary key default true check(id),enabled boolean not null default false);
insert into billing_private.settings default values;
create table billing_private.operators(user_id uuid primary key references auth.users(id) on delete restrict);
create table billing_private.wallets(user_id uuid primary key references auth.users(id) on delete restrict,
 balance bigint not null default 0 check(balance between 0 and 9007199254740991),held bigint not null default 0 check(held between 0 and 9007199254740991));
create table billing_private.ledger(id bigint generated always as identity primary key,user_id uuid not null references auth.users(id) on delete restrict,
 kind text not null check(kind in('purchase','reward','reserve','settle','release','reversal')),reference text not null check(length(reference) between 1 and 240),
 delta bigint not null,held_delta bigint not null default 0,created_at timestamptz not null default now(),unique(user_id,kind,reference));
create index ledger_user_date on billing_private.ledger(user_id,created_at desc,id desc);
create table billing_private.item_access(user_id uuid not null references auth.users(id) on delete restrict,
 item_id uuid not null references public.inventory_items(id) on delete restrict,successful_runs bigint not null default 0 check(successful_runs>=0),
 primary key(user_id,item_id));
create table billing_private.reservations(job_id uuid primary key references public.research_jobs(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete restrict,item_id uuid not null references public.inventory_items(id) on delete restrict,
 state text not null check(state in('reserved','settled','released')),tokens integer not null check(tokens in(0,1)),attempt integer not null default 1 check(attempt>0),
 created_at timestamptz not null default now());
create index item_access_item on billing_private.item_access(item_id);
create index reservations_account on billing_private.reservations(user_id);
create index reservations_item on billing_private.reservations(item_id);
create unique index one_reserved_item on billing_private.reservations(user_id,item_id) where state='reserved';
create table billing_private.packs(id text primary key check(id~'^[a-z0-9][a-z0-9_-]{0,79}$'),tokens integer not null check(tokens between 1 and 10000),
 price_minor integer not null check(price_minor=tokens*50),active boolean not null default false);
create table billing_private.purchases(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete restrict,
 workspace_id uuid not null references public.workspaces(id) on delete restrict,connection_id uuid not null references public.store_connections(id) on delete restrict,
 pack_id text not null references billing_private.packs(id),shop text not null check(shop~'^[a-z0-9][a-z0-9-]*\.myshopify\.com$'),
 tokens integer not null check(tokens>0),price_minor integer not null check(price_minor=tokens*50),
 provider_id text unique,state text not null default 'creating' check(state in('creating','pending','active','declined','expired','review')),
 confirmation_url text,created_at timestamptz not null default now(),credited_at timestamptz);
create index purchases_user_date on billing_private.purchases(user_id,created_at desc);
create index purchases_workspace on billing_private.purchases(workspace_id);
create index purchases_pack on billing_private.purchases(pack_id);
create unique index one_pending_pack on billing_private.purchases(user_id,connection_id,pack_id) where state in('creating','pending');
create index purchases_connection on billing_private.purchases(connection_id);
-- Explicitly private even if this schema is accidentally added to the Data API.
alter table billing_private.settings enable row level security;
alter table billing_private.operators enable row level security;
alter table billing_private.wallets enable row level security;
alter table billing_private.ledger enable row level security;
alter table billing_private.item_access enable row level security;
alter table billing_private.reservations enable row level security;
alter table billing_private.packs enable row level security;
alter table billing_private.purchases enable row level security;
revoke all on all tables in schema billing_private from public,anon,authenticated;
grant all on all tables in schema billing_private to service_role;
grant usage,select on all sequences in schema billing_private to service_role;

create function billing_private.authorize_user(a uuid,s uuid) returns void language plpgsql security definer set search_path='' as $$ begin
 if a is null or not exists(select 1 from auth.sessions x join auth.users u on u.id=x.user_id where x.id=s and x.user_id=a
 and (x.not_after is null or x.not_after>now()) and u.email_confirmed_at is not null and not u.is_anonymous)
 then raise exception 'Active confirmed account required' using errcode='42501';end if;
end; $$;
-- All balance changes use the account lock. Idempotency never trusts client balances.
create function billing_private.adjust(a uuid,k text,r text,d bigint,h bigint) returns void language plpgsql security invoker set search_path='' as $$ begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('wallet:'||a::text,0));
 if exists(select 1 from billing_private.ledger where user_id=a and kind=k and reference=r) then
  if not exists(select 1 from billing_private.ledger where user_id=a and kind=k and reference=r and delta=d and held_delta=h) then raise exception 'Conflicting token event' using errcode='40001';end if;return;
 end if;
 insert into billing_private.wallets(user_id) values(a) on conflict do nothing;
 update billing_private.wallets set balance=balance+d,held=held+h where user_id=a and balance+d>=0 and held+h>=0;
 if not found then raise exception 'Not enough tokens. Your item and photos are retained.' using errcode='P0402';end if;
 insert into billing_private.ledger(user_id,kind,reference,delta,held_delta) values(a,k,r,d,h);
end; $$;
-- Trusted, evidence-bound grants for moderated rewards. No public reward mint endpoint.
create function public.merchant_token_reward(p_user_id uuid,p_tokens integer,p_evidence text) returns void language plpgsql security invoker set search_path='' as $$ begin
 if p_tokens is null or p_tokens not between 1 and 10000 or p_evidence is null or length(p_evidence) not between 1 and 180 then raise exception 'Verified reward evidence required';end if;
 perform billing_private.adjust(p_user_id,'reward',p_evidence,p_tokens,0);
end; $$;
create function public.merchant_token_status() returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid();s uuid;result jsonb;begin
 begin s:=(auth.jwt()->>'session_id')::uuid;exception when others then raise exception 'Sign in again' using errcode='42501';end;
 perform billing_private.authorize_user(a,s);
 select jsonb_build_object('configured',true,'enabled',(select enabled from billing_private.settings where id),
 'unlimited',exists(select 1 from billing_private.operators where user_id=a),
 'balance',coalesce((select balance from billing_private.wallets where user_id=a),0),
 'reserved',coalesce((select held from billing_private.wallets where user_id=a),0),
 'packs',coalesce((select jsonb_agg(jsonb_build_object('id',id,'tokens',tokens,'priceMinor',price_minor,'currency','USD') order by tokens) from billing_private.packs where active),'[]'::jsonb),
 'purchases',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from(select id,workspace_id,shop,tokens,price_minor,state,created_at from billing_private.purchases where user_id=a order by created_at desc limit 20)x),'[]'::jsonb),
 'history',coalesce((select jsonb_agg(to_jsonb(x) order by x.id desc) from(select id,kind,delta,held_delta,created_at from billing_private.ledger where user_id=a order by id desc limit 50)x),'[]'::jsonb)) into result;return result;
end; $$;
create function public.merchant_token_quote(p_item_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid();s uuid;n bigint;u boolean;begin
 begin s:=(auth.jwt()->>'session_id')::uuid;exception when others then raise exception 'Sign in again' using errcode='42501';end;
 perform billing_private.authorize_user(a,s);
 if p_item_id is not null and not exists(select 1 from public.inventory_items i join public.workspace_members m on m.workspace_id=i.workspace_id where i.id=p_item_id and m.user_id=a) then raise exception 'Item access required' using errcode='42501';end if;
 select successful_runs into n from billing_private.item_access where user_id=a and item_id=p_item_id;n:=coalesce(n,0);
 u:=exists(select 1 from billing_private.operators where user_id=a);
 return jsonb_build_object('successfulRuns',n,'unlimited',u,'tokens',case when u or n%2=1 then 0 else 1 end,
 'pending',exists(select 1 from billing_private.reservations where user_id=a and item_id=p_item_id and state='reserved'));
end; $$;
-- Buying intent fixes the payer to auth.uid(), the pack to server data, and the store to the workspace.
create function public.merchant_token_purchase_start(p_pack_id text,p_workspace_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid();s uuid;c public.store_connections;p billing_private.packs;r billing_private.purchases;fresh boolean:=false;begin
 begin s:=(auth.jwt()->>'session_id')::uuid;exception when others then raise exception 'Sign in again' using errcode='42501';end;
 perform billing_private.authorize_user(a,s);
 perform connector_private.authorize_actor(a,p_workspace_id,s,true);
 if not coalesce((select enabled from billing_private.settings where id),false) then raise exception 'Token purchases are not enabled' using errcode='42501';end if;
 if exists(select 1 from billing_private.operators where user_id=a) then raise exception 'Your operator account has unlimited access';end if;
 select * into c from public.store_connections where workspace_id=p_workspace_id and provider='shopify' and status='connected' and auth_method='oauth';
 if c.id is null then raise exception 'Connect Shopify through Merchant’s Square before buying tokens' using errcode='P0002';end if;
 select * into p from billing_private.packs where id=p_pack_id and active;
 if p.id is null then raise exception 'This token pack is unavailable' using errcode='P0002';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('purchase:'||a::text,0));
 select * into r from billing_private.purchases where user_id=a and connection_id=c.id and pack_id=p.id and state in('creating','pending') order by created_at desc limit 1;
 if r.id is null then fresh:=true;insert into billing_private.purchases(user_id,workspace_id,connection_id,pack_id,shop,tokens,price_minor)
 values(a,p_workspace_id,c.id,p.id,c.domain,p.tokens,p.price_minor) returning * into r;end if;
 return jsonb_build_object('purchase',to_jsonb(r),'created',fresh);
end; $$;
-- Service-only: the provider result is verified in Edge before this transition.
create function public.merchant_token_purchase_update(p_id uuid,p_provider_id text,p_state text,p_shop text,p_tokens integer,p_price_minor integer,p_confirmation_url text default null)
returns jsonb language plpgsql security invoker set search_path='' as $$ declare p billing_private.purchases;begin
 select * into p from billing_private.purchases where id=p_id for update;
 if p.id is null or p.shop is distinct from p_shop or p.tokens is distinct from p_tokens or p.price_minor is distinct from p_price_minor
 or p_provider_id is null or p_provider_id!~'^gid://shopify/AppPurchaseOneTime/[0-9]+$' or (p.provider_id is not null and p.provider_id<>p_provider_id)
 or p_state not in('pending','active','declined','expired','review') then raise exception 'Payment requires review' using errcode='40001';end if;
 if p.credited_at is not null then return to_jsonb(p);end if;
 update billing_private.purchases set provider_id=p_provider_id,state=p_state,confirmation_url=p_confirmation_url where id=p_id returning * into p;
 if p_state='active' then
  perform billing_private.adjust(p.user_id,'purchase',p.provider_id,p.tokens,0);
  update billing_private.purchases set credited_at=now() where id=p_id returning * into p;
 end if;return to_jsonb(p);
end; $$;
-- Reserve on the job's first queued state; settle/release in the SAME transaction as its result.
alter table public.research_jobs add column requested_session_id uuid;
create function billing_private.research_credit() returns trigger language plpgsql security definer set search_path='' as $$
declare r billing_private.reservations;n bigint;cost integer;attempt integer;actor uuid;ref text;enabled boolean;begin
 select * into r from billing_private.reservations where job_id=new.id;
 if r.job_id is not null and r.state='reserved' and (new.requested_by is distinct from r.user_id or new.item_id is distinct from r.item_id) then raise exception 'Research payer cannot change' using errcode='42501';end if;
 select s.enabled into enabled from billing_private.settings s where id;
 if new.status='queued' and (tg_op='INSERT' or old.status='failed') and enabled then
  actor:=new.requested_by;
  perform connector_private.authorize_actor(actor,new.workspace_id,new.requested_session_id,false);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('wallet:'||actor::text,0));
  if r.state='reserved' then return new;end if;
  if r.state='settled' then raise exception 'Successful job cannot restart' using errcode='40001';end if;
  insert into billing_private.item_access(user_id,item_id) values(actor,new.item_id) on conflict do nothing;
  select successful_runs into n from billing_private.item_access where user_id=actor and item_id=new.item_id;
  cost:=case when n%2=1 or exists(select 1 from billing_private.operators where user_id=actor) then 0 else 1 end;
  attempt:=coalesce(r.attempt,0)+1;ref:=new.id::text||':'||attempt::text;
  perform billing_private.adjust(actor,'reserve',ref,-cost,cost);
  insert into billing_private.reservations(job_id,user_id,item_id,state,tokens,attempt) values(new.id,actor,new.item_id,'reserved',cost,attempt)
   on conflict(job_id) do update set state='reserved',tokens=excluded.tokens,attempt=excluded.attempt,user_id=excluded.user_id,item_id=excluded.item_id;
 elsif new.status in('succeeded','failed') and r.state='reserved' then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('wallet:'||r.user_id::text,0));
  ref:=new.id::text||':'||r.attempt::text;
  if new.status='succeeded' then
   perform billing_private.adjust(r.user_id,'settle',ref,0,-r.tokens);
   update billing_private.item_access set successful_runs=successful_runs+1 where user_id=r.user_id and item_id=r.item_id;
   update billing_private.reservations set state='settled' where job_id=new.id;
  else
   perform billing_private.adjust(r.user_id,'release',ref,r.tokens,-r.tokens);
   update billing_private.reservations set state='released' where job_id=new.id;
  end if;
 end if;return new;
end; $$;
create trigger merchant_research_credit after insert or update on public.research_jobs for each row execute function billing_private.research_credit();
create function public.merchant_validate_research_credit(p_job_id uuid) returns boolean language plpgsql security invoker set search_path='' as $$declare enabled boolean;begin
 select s.enabled into enabled from billing_private.settings s where id;
 if enabled is null then raise exception 'Token configuration is unavailable' using errcode='42501';end if;
 if not enabled then return true;end if;
 if exists(select 1 from public.research_jobs j join billing_private.reservations r on r.job_id=j.id
 join public.workspace_members m on m.workspace_id=j.workspace_id and m.user_id=j.requested_by
 where j.id=p_job_id and j.status='running' and r.state='reserved' and r.user_id=j.requested_by and r.item_id=j.item_id) then return true;end if;
 raise exception 'A valid token reservation is required before research' using errcode='42501';
end; $$;
revoke all on all functions in schema billing_private from public,anon,authenticated;
grant execute on all functions in schema billing_private to service_role;
revoke all on function public.merchant_token_reward(uuid,integer,text),public.merchant_token_status(),public.merchant_token_quote(uuid),
 public.merchant_token_purchase_start(text,uuid),public.merchant_token_purchase_update(uuid,text,text,text,integer,integer,text),public.merchant_validate_research_credit(uuid) from public,anon,authenticated;
grant execute on function public.merchant_token_status(),public.merchant_token_quote(uuid),public.merchant_token_purchase_start(text,uuid) to authenticated;
grant execute on function public.merchant_token_reward(uuid,integer,text),public.merchant_token_purchase_update(uuid,text,text,text,integer,integer,text),public.merchant_validate_research_credit(uuid) to service_role;
create function public.merchant_token_purchase_get(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid();s uuid;r billing_private.purchases;begin
 begin s:=(auth.jwt()->>'session_id')::uuid;exception when others then raise exception 'Sign in again' using errcode='42501';end;
 perform billing_private.authorize_user(a,s);select * into r from billing_private.purchases where id=p_id and user_id=a;
 if r.id is null then raise exception 'Purchase not found' using errcode='P0002';end if;return to_jsonb(r);
end; $$;
create function public.merchant_token_purchase_find(p_provider_id text) returns jsonb language sql security invoker set search_path='' as $$select to_jsonb(p) from billing_private.purchases p where provider_id=p_provider_id;$$;
revoke all on function public.merchant_token_purchase_get(uuid),public.merchant_token_purchase_find(text) from public,anon,authenticated;
grant execute on function public.merchant_token_purchase_get(uuid) to authenticated;
grant execute on function public.merchant_token_purchase_find(text) to service_role;
-- Preserve the one accepted operator allowance through the verified, completed import mapping.
-- This grants no wallet balance, rewards or historical purchases to any customer.
do $$declare mapped uuid;n integer;begin
 if exists(select 1 from merchant_private.import_runs where id='cfeddb44-f8b7-49d3-a3c4-7675b769feb2' and status='imported') then
  select count(*),min((i.identity_map->>(r.payload->>'user_id')))::uuid into n,mapped
  from merchant_private.source_records r join merchant_private.import_runs i on i.id=r.import_id
  join auth.users u on u.id::text=i.identity_map->>(r.payload->>'user_id')
  where i.id='cfeddb44-f8b7-49d3-a3c4-7675b769feb2' and r.relation='public.right2inv_owner_allowances'
  and u.email_confirmed_at is not null and not u.is_anonymous;
  if n<>1 then raise exception 'Verify the original operator allowance mapping before deployment';end if;
  insert into billing_private.operators(user_id) values(mapped);
 end if;
end; $$;
