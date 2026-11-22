-- Unapplied migration; existing credentials are retained.
alter table public.store_connections drop constraint store_connections_auth_method_check;
alter table public.store_connections add constraint store_connections_auth_method_check check(auth_method in('client_credentials','access_token','personal_token','oauth'));
alter table connector_private.credentials add column refresh_lease uuid,add column refresh_deadline timestamptz;
create function public.merchant_connection_refresh_claim(p_actor_id uuid,p_workspace_id uuid,p_session_id uuid,p_expected_version bigint,p_lease uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$declare c public.store_connections;v connector_private.credentials;begin
 perform connector_private.authorize_actor(p_actor_id,p_workspace_id,p_session_id,false);
 select * into c from public.store_connections where workspace_id=p_workspace_id and provider='shopify' and status='connected' for update;
 if c.id is null or c.auth_method<>'oauth' then raise exception 'Reconnect this Shopify store' using errcode='40001';end if;
 select * into strict v from connector_private.credentials where connection_id=c.id for update;
 if v.version<>p_expected_version then raise exception 'Shopify credentials changed; retry the operation' using errcode='40001';end if;
 if v.refresh_deadline>now() then raise exception 'Shopify connection is renewing; retry shortly' using errcode='40001';end if;
 if p_lease is null then raise exception 'Refresh lease required';end if;
 update connector_private.credentials set refresh_lease=p_lease,refresh_deadline=now()+interval '45 seconds' where connection_id=c.id;
 return jsonb_build_object('connection',to_jsonb(c),'envelope',v.envelope,'credential_version',v.version);
end; $$;
create function public.merchant_connection_refresh_finish(p_actor_id uuid,p_workspace_id uuid,p_session_id uuid,p_expected_version bigint,p_lease uuid,p_envelope jsonb,p_failed boolean default false)
returns bigint language plpgsql security invoker set search_path='' as $$declare c public.store_connections;v connector_private.credentials;begin
 perform connector_private.authorize_actor(p_actor_id,p_workspace_id,p_session_id,false);
 select * into c from public.store_connections where workspace_id=p_workspace_id and provider='shopify' and status='connected' for update;
 if c.id is null or c.auth_method<>'oauth' then raise exception 'Shopify connection changed' using errcode='40001';end if;
 select * into strict v from connector_private.credentials where connection_id=c.id for update;
 if v.version<>p_expected_version or v.refresh_lease is distinct from p_lease or v.refresh_deadline<=now() then raise exception 'Shopify connection changed' using errcode='40001';end if;
 if p_failed then
  update public.store_connections set status='needs_reauth',version=version+1,updated_at=now() where id=c.id;
 elsif p_envelope is null or jsonb_typeof(p_envelope)<>'object' or octet_length(p_envelope::text)>50000 then raise exception 'Encrypted authorization required';end if;
 update connector_private.credentials set envelope=coalesce(p_envelope,envelope),version=version+1,refresh_lease=null,refresh_deadline=null where connection_id=c.id returning version into v.version;
 return v.version;
end; $$;
-- A signed old delivery cannot remove a newer installation: Edge probes the current,
-- unexpired token, then SQL checks both metadata and credential revisions.
create function public.merchant_shopify_webhook_connection(p_shop text,p_external_id text) returns jsonb language sql security invoker set search_path='' as $$
 select jsonb_build_object('connection',to_jsonb(c),'envelope',v.envelope,'credential_version',v.version) from public.store_connections c
 join connector_private.credentials v on v.connection_id=c.id where c.provider='shopify' and c.domain=p_shop and c.external_account_id=p_external_id and c.auth_method='oauth' and c.status='connected';$$;
create function public.merchant_shopify_uninstalled(p_shop text,p_external_id text,p_version bigint,p_credential_version bigint) returns void language plpgsql security invoker set search_path='' as $$declare c public.store_connections;v connector_private.credentials;begin
 select * into c from public.store_connections where provider='shopify' and domain=p_shop and external_account_id=p_external_id and auth_method='oauth' for update;
 if c.id is null then return;end if;
 select * into v from connector_private.credentials where connection_id=c.id for update;
 if c.version<>p_version or v.version<>p_credential_version then raise exception 'Installation changed; reconcile again' using errcode='40001';end if;
 delete from connector_private.credentials where connection_id=c.id;
 update public.store_connections set status='disconnected',version=version+1,updated_at=now() where id=c.id;
end; $$;
revoke all on function public.merchant_connection_refresh_claim(uuid,uuid,uuid,bigint,uuid),public.merchant_connection_refresh_finish(uuid,uuid,uuid,bigint,uuid,jsonb,boolean),public.merchant_shopify_webhook_connection(text,text),public.merchant_shopify_uninstalled(text,text,bigint,bigint) from public,anon,authenticated;
grant execute on function public.merchant_connection_refresh_claim(uuid,uuid,uuid,bigint,uuid),public.merchant_connection_refresh_finish(uuid,uuid,uuid,bigint,uuid,jsonb,boolean),public.merchant_shopify_webhook_connection(text,text),public.merchant_shopify_uninstalled(text,text,bigint,bigint) to service_role;
