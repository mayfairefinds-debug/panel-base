-- Synthetic tenants, no provider requests, every fixture is rolled back.
begin;
insert into auth.users(id,email_confirmed_at,is_anonymous) values
 ('a6000000-0000-0000-0000-000000000001',now(),false),('a6000000-0000-0000-0000-000000000002',now(),false),
 ('a6000000-0000-0000-0000-000000000003',now(),false),('a6000000-0000-0000-0000-000000000004',now(),false);
insert into auth.sessions(id,user_id,created_at) select ('d6000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,('a6000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,now() from generate_series(1,4) i;
insert into public.workspaces(id,name) values('b6000000-0000-0000-0000-000000000001','Business A fixture'),('b6000000-0000-0000-0000-000000000002','Business B fixture');
insert into public.workspace_members(workspace_id,user_id,role) values
 ('b6000000-0000-0000-0000-000000000001','a6000000-0000-0000-0000-000000000001','owner'),
 ('b6000000-0000-0000-0000-000000000002','a6000000-0000-0000-0000-000000000002','owner'),
 ('b6000000-0000-0000-0000-000000000001','a6000000-0000-0000-0000-000000000003','member');
set local role service_role;
select public.merchant_connection_save('a6000000-0000-0000-0000-000000000001','b6000000-0000-0000-0000-000000000001','d6000000-0000-0000-0000-000000000001','shopify','fixture-shop-a','fixture-a.myshopify.com','A','client_credentials','{}','{"version":"1","iv":"fixture","ciphertext":"fixture"}',0);
select public.merchant_connection_save('a6000000-0000-0000-0000-000000000002','b6000000-0000-0000-0000-000000000002','d6000000-0000-0000-0000-000000000002','shopify','fixture-shop-b','fixture-b.myshopify.com','B','client_credentials','{}','{"version":"1","iv":"fixture","ciphertext":"fixture"}',0);
do $$begin
 perform public.merchant_connection_read('a6000000-0000-0000-0000-000000000003','b6000000-0000-0000-0000-000000000001','d6000000-0000-0000-0000-000000000003','shopify');
 begin
  perform public.merchant_connection_read('a6000000-0000-0000-0000-000000000001','b6000000-0000-0000-0000-000000000002','d6000000-0000-0000-0000-000000000001','shopify');
  raise exception 'Cross-tenant credential use accepted';exception when insufficient_privilege then null;end;
 begin
  perform public.merchant_connection_disconnect('a6000000-0000-0000-0000-000000000003','b6000000-0000-0000-0000-000000000001','d6000000-0000-0000-0000-000000000003','shopify',1);
  raise exception 'Member managed credentials';exception when insufficient_privilege then null;end;
 begin
  perform public.merchant_connection_disconnect('a6000000-0000-0000-0000-000000000001','b6000000-0000-0000-0000-000000000001','d6000000-0000-0000-0000-000000000002','shopify',1);
  raise exception 'Another account session accepted';exception when insufficient_privilege then null;end;
 begin
  perform public.merchant_connection_save('a6000000-0000-0000-0000-000000000001','b6000000-0000-0000-0000-000000000001','d6000000-0000-0000-0000-000000000001','shopify','fixture-shop-a','fixture-a.myshopify.com','A','client_credentials','{}','{"version":"1","iv":"fixture","ciphertext":"fixture"}',0);
  raise exception 'Stale replacement accepted';exception when serialization_failure then null;end;
 begin
  perform public.merchant_connection_save('a6000000-0000-0000-0000-000000000001','b6000000-0000-0000-0000-000000000001','d6000000-0000-0000-0000-000000000001','shopify','fixture-shop-b','fixture-b.myshopify.com','B','client_credentials','{}','{"version":"1","iv":"fixture","ciphertext":"fixture"}',1);
  raise exception 'Existing workspace store retargeted';exception when serialization_failure then null;end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a6000000-0000-0000-0000-000000000001","session_id":"d6000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
do $$declare f record;begin
 if (select count(*) from public.store_connections)<>1 or exists(select 1 from public.store_connections where external_account_id='fixture-shop-b') then raise exception 'Metadata tenant leak';end if;
 if has_schema_privilege(current_user,'connector_private','USAGE') then raise exception 'Credential schema exposed';end if;
 begin perform 1 from connector_private.credentials;raise exception 'Credential table exposed';exception when insufficient_privilege then null;end;
 if has_table_privilege(current_user,'public.store_connections','INSERT') or has_table_privilege(current_user,'public.workspace_members','UPDATE') then raise exception 'Client privilege escalation exposed';end if;
 for f in select p.oid from pg_proc p where proname in('merchant_connection_read','merchant_connection_save','merchant_connection_disconnect','merchant_import_connection') loop
 if has_function_privilege(current_user,f.oid,'EXECUTE') or has_function_privilege('anon',f.oid,'EXECUTE') then raise exception 'Credential RPC exposed';end if;end loop;
end $$;
select set_config('request.jwt.claims','{"sub":"a6000000-0000-0000-0000-000000000004","session_id":"d6000000-0000-0000-0000-000000000004","role":"authenticated"}',true);
do $$declare w uuid;again uuid;begin
 if exists(select 1 from public.store_connections) then raise exception 'Outsider metadata exposed';end if;
 w:=public.merchant_create_workspace('Personal fixture');again:=public.merchant_create_workspace('Retry fixture');
 if w<>again or (select count(*) from public.workspace_members)<>1 then raise exception 'Personal creation not idempotent/isolated';end if;
end $$;
reset role;
delete from public.workspace_members where user_id='a6000000-0000-0000-0000-000000000003';
delete from auth.sessions where id='d6000000-0000-0000-0000-000000000001';
set local role service_role;
do $$begin
 begin perform public.merchant_connection_read('a6000000-0000-0000-0000-000000000003','b6000000-0000-0000-0000-000000000001','d6000000-0000-0000-0000-000000000003','shopify');raise exception 'Revoked member accepted';exception when insufficient_privilege then null;end;
 begin perform public.merchant_connection_read('a6000000-0000-0000-0000-000000000001','b6000000-0000-0000-0000-000000000001','d6000000-0000-0000-0000-000000000001','shopify');raise exception 'Revoked session accepted';exception when insufficient_privilege then null;end;
 perform public.merchant_connection_disconnect('a6000000-0000-0000-0000-000000000002','b6000000-0000-0000-0000-000000000002','d6000000-0000-0000-0000-000000000002','shopify',1);
 if exists(select 1 from connector_private.credentials where workspace_id='b6000000-0000-0000-0000-000000000002') then raise exception 'Disconnected ciphertext retained';end if;
end $$;
reset role;
rollback;
select 'tenant isolation, least privilege, stale changes, personal onboarding, session/membership revocation and disconnect passed; fixtures rolled back' result;
