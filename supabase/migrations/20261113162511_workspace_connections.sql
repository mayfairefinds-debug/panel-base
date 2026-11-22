-- Tenant boundaries: public metadata, private encrypted credentials, no customer globals.
create schema connector_private;
create schema account_private;
revoke all on schema connector_private from public,anon,authenticated;
revoke all on schema account_private from public,anon,authenticated;
grant usage on schema connector_private,account_private to service_role;
create table public.store_connections (
 id uuid primary key default gen_random_uuid(),workspace_id uuid not null references public.workspaces(id) on delete restrict,
 provider text not null check(provider in('shopify','whatnot')),external_account_id text not null check(length(external_account_id) between 1 and 300),
 domain text not null check(length(domain)<=300),label text not null check(length(label) between 1 and 300),
 auth_method text not null check(auth_method in('client_credentials','access_token','personal_token')),
 status text not null default 'connected' check(status in('connected','disconnected','needs_reauth')),
 scopes text[] not null default '{}',version bigint not null default 1 check(version>0),
 connected_by uuid not null references auth.users(id) on delete restrict,
 connected_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(workspace_id,provider),unique(provider,external_account_id),unique(workspace_id,id)
);
create index store_connections_actor on public.store_connections(connected_by);
create table connector_private.credentials (
 connection_id uuid primary key references public.store_connections(id) on delete restrict,
 workspace_id uuid not null,
 envelope jsonb not null check(jsonb_typeof(envelope)='object'),version bigint not null default 1,
 foreign key(workspace_id,connection_id) references public.store_connections(workspace_id,id) on delete restrict
);
create table public.personal_workspaces (
 user_id uuid primary key references auth.users(id) on delete restrict,
 workspace_id uuid not null unique references public.workspaces(id) on delete restrict
);
alter table public.store_connections enable row level security;
alter table public.personal_workspaces enable row level security;
alter table connector_private.credentials enable row level security;
revoke all on public.store_connections,public.personal_workspaces from public,anon,authenticated;
revoke all on all tables in schema connector_private from public,anon,authenticated;
grant select on public.store_connections,public.personal_workspaces to authenticated;
grant all on public.store_connections,public.personal_workspaces to service_role;
grant all on all tables in schema connector_private to service_role;
create policy member_connection_metadata on public.store_connections for select to authenticated
using(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())));
create policy own_personal_workspace on public.personal_workspaces for select to authenticated using(user_id=(select auth.uid()));
-- Private definer checks only membership and active, verified Auth sessions. No credentials.
create function connector_private.authorize_actor(a uuid,w uuid,s uuid,manage boolean default false)
returns void language plpgsql security definer set search_path='' as $$ begin
 if not exists(select 1 from public.workspace_members m where m.workspace_id=w and m.user_id=a and (not manage or m.role in('owner','admin')))
 or not exists(select 1 from auth.sessions x join auth.users u on u.id=x.user_id where x.id=s and x.user_id=a and (x.not_after is null or x.not_after>now()) and u.email_confirmed_at is not null and not u.is_anonymous)
 then raise exception 'Active authorized workspace session required' using errcode='42501'; end if;
end; $$;
create function account_private.create_personal_workspace(n text) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();s uuid;w uuid;begin
 begin s:=(auth.jwt()->>'session_id')::uuid;exception when others then raise exception 'Sign in again' using errcode='42501';end;
 if u is null or not exists(select 1 from auth.sessions x join auth.users a on a.id=x.user_id where x.id=s and x.user_id=u and (x.not_after is null or x.not_after>now()) and a.email_confirmed_at is not null and not a.is_anonymous) then raise exception 'Confirmed account session required' using errcode='42501';end if;
 if n is null or length(btrim(n)) not between 1 and 120 then raise exception 'Use a workspace name up to 120 characters';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('personal-workspace:'||u::text,0));
 select workspace_id into w from public.personal_workspaces where user_id=u;
 if w is not null then
  if not exists(select 1 from public.workspace_members where user_id=u and workspace_id=w and role='owner') then raise exception 'Workspace access was revoked' using errcode='42501';end if;
  return w;
 end if;
 insert into public.workspaces(name) values(btrim(n)) returning id into w;
 insert into public.workspace_members(workspace_id,user_id,role) values(w,u,'owner');
 insert into public.personal_workspaces(user_id,workspace_id) values(u,w);
 return w;
end; $$;
create function public.merchant_create_workspace(p_name text) returns uuid language sql security invoker set search_path='' as $$select account_private.create_personal_workspace(p_name)$$;
revoke all on function account_private.create_personal_workspace(text) from public,anon;
grant usage on schema account_private to authenticated;
grant execute on function account_private.create_personal_workspace(text),public.merchant_create_workspace(text) to authenticated;
revoke all on function public.merchant_create_workspace(text) from public,anon;

-- Every credential RPC is service-only. Ciphertext is the only secret material crossing SQL APIs.
create function public.merchant_connection_read(p_actor_id uuid,p_workspace_id uuid,p_session_id uuid,p_provider text)
returns jsonb language plpgsql security invoker set search_path='' as $$ declare c public.store_connections;v connector_private.credentials;begin
 perform connector_private.authorize_actor(p_actor_id,p_workspace_id,p_session_id,false);
 select * into c from public.store_connections where workspace_id=p_workspace_id and provider=p_provider;
 if c.id is null or c.status<>'connected' then raise exception 'Connect this workspace to its store first' using errcode='P0002';end if;
 select * into strict v from connector_private.credentials where connection_id=c.id and workspace_id=p_workspace_id;
 return jsonb_build_object('connection',to_jsonb(c),'envelope',v.envelope,'credential_version',v.version);
end; $$;
create function public.merchant_connection_save(p_actor_id uuid,p_workspace_id uuid,p_session_id uuid,p_provider text,p_external_account_id text,p_domain text,p_label text,p_auth_method text,p_scopes text[],p_envelope jsonb,p_expected_version bigint)
returns jsonb language plpgsql security invoker set search_path='' as $$declare c public.store_connections;begin
 perform connector_private.authorize_actor(p_actor_id,p_workspace_id,p_session_id,true);
 if p_envelope is null or jsonb_typeof(p_envelope)<>'object' or octet_length(p_envelope::text)>50000 then raise exception 'Invalid encrypted credential';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('connection:'||p_workspace_id::text||':'||p_provider,0));
 select * into c from public.store_connections where workspace_id=p_workspace_id and provider=p_provider for update;
 if coalesce(c.version,0)<>p_expected_version then raise exception 'Connection changed. Refresh before saving' using errcode='40001';end if;
 if c.id is not null and c.external_account_id<>p_external_account_id then raise exception 'This workspace belongs to another store. Create a separate workspace for a different store' using errcode='40001';end if;
 if c.id is null then
  insert into public.store_connections(workspace_id,provider,external_account_id,domain,label,auth_method,scopes,connected_by)
  values(p_workspace_id,p_provider,p_external_account_id,p_domain,p_label,p_auth_method,p_scopes,p_actor_id) returning * into c;
 else
  update public.store_connections set domain=p_domain,label=p_label,auth_method=p_auth_method,scopes=p_scopes,status='connected',connected_by=p_actor_id,connected_at=now(),updated_at=now(),version=version+1 where id=c.id returning * into c;
 end if;
 insert into connector_private.credentials(connection_id,workspace_id,envelope) values(c.id,p_workspace_id,p_envelope)
 on conflict(connection_id) do update set envelope=excluded.envelope,version=connector_private.credentials.version+1;
 insert into public.audit_events(workspace_id,actor_user_id,event_type,after_json) values(p_workspace_id,p_actor_id,'store_connection_saved',jsonb_build_object('connection_id',c.id,'provider',c.provider,'external_account_id',c.external_account_id));
 return to_jsonb(c);
end; $$;
create function public.merchant_connection_disconnect(p_actor_id uuid,p_workspace_id uuid,p_session_id uuid,p_provider text,p_expected_version bigint)
returns void language plpgsql security invoker set search_path='' as $$declare c public.store_connections;begin
 perform connector_private.authorize_actor(p_actor_id,p_workspace_id,p_session_id,true);
 select * into strict c from public.store_connections where workspace_id=p_workspace_id and provider=p_provider for update;
 if c.version<>p_expected_version then raise exception 'Connection changed. Refresh before disconnecting' using errcode='40001';end if;
 delete from connector_private.credentials where workspace_id=p_workspace_id and connection_id=c.id;
 update public.store_connections set status='disconnected',version=version+1,updated_at=now() where id=c.id;
 insert into public.audit_events(workspace_id,actor_user_id,event_type,after_json) values(p_workspace_id,p_actor_id,'store_connection_disconnected',jsonb_build_object('connection_id',c.id,'provider',c.provider));
end; $$;
-- Root-only transition from the old single-store configuration; never callable by a customer.
create function public.merchant_import_connection(p_workspace_id uuid,p_provider text,p_external_account_id text,p_domain text,p_label text,p_auth_method text,p_scopes text[],p_envelope jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$declare a uuid;c public.store_connections;begin
 select user_id into strict a from public.workspace_members where workspace_id=p_workspace_id and role='owner';
 select * into c from public.store_connections where workspace_id=p_workspace_id and provider=p_provider;
 if c.id is not null then return to_jsonb(c);end if;
 insert into public.store_connections(workspace_id,provider,external_account_id,domain,label,auth_method,scopes,connected_by)
 values(p_workspace_id,p_provider,p_external_account_id,p_domain,p_label,p_auth_method,p_scopes,a) returning * into c;
 insert into connector_private.credentials(connection_id,workspace_id,envelope) values(c.id,p_workspace_id,p_envelope);
 insert into public.audit_events(workspace_id,actor_user_id,event_type,after_json) values(p_workspace_id,a,'store_connection_imported',jsonb_build_object('connection_id',c.id,'provider',c.provider));
 return to_jsonb(c);
end; $$;
-- Revoke default function execution, including inherited PUBLIC, before granting server-only use.
revoke all on all functions in schema connector_private from public,anon,authenticated;
grant execute on all functions in schema connector_private to service_role;
do $$declare f record;begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in('merchant_connection_read','merchant_connection_save','merchant_connection_disconnect','merchant_import_connection') loop
 execute 'revoke all on function '||f.signature||' from public,anon,authenticated';
 execute 'grant execute on function '||f.signature||' to service_role';
 end loop;
end $$;
