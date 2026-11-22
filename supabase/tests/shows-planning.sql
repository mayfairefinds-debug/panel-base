-- Destination-only temporary identities. No provider calls, events or stock writes.
begin;
insert into auth.users(id) values('a7000000-0000-0000-0000-000000000001'),('a7000000-0000-0000-0000-000000000002');
insert into public.workspaces(id,name) values('b7000000-0000-0000-0000-000000000001','Shows fixture');
insert into public.workspace_members(workspace_id,user_id,role) values('b7000000-0000-0000-0000-000000000001','a7000000-0000-0000-0000-000000000001','member');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a7000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
do $$ declare result jsonb;begin
 result:=public.merchant_save_shows('b7000000-0000-0000-0000-000000000001',0,'{"channel":"whatnot","preparations":{"sessions":[]}}','e7000000-0000-0000-0000-000000000001');
 if result->>'version'<>'1' then raise exception 'First save failed'; end if;
 -- Lost acknowledgement retries the exact request, without version increments.
 result:=public.merchant_save_shows('b7000000-0000-0000-0000-000000000001',0,'{"channel":"whatnot","preparations":{"sessions":[]}}','e7000000-0000-0000-0000-000000000001');
 if result->>'version'<>'1' then raise exception 'Retry duplicated save'; end if;
 begin
 perform public.merchant_save_shows('b7000000-0000-0000-0000-000000000001',0,'{"channel":"ebay"}','e7000000-0000-0000-0000-000000000002');
 raise exception 'Stale save accepted';
 exception when serialization_failure then null; end;
 perform public.merchant_save_preferences('b7000000-0000-0000-0000-000000000001','{"shows":{"channel":"ebay"},"intake":{"test":"fixture"},"publishing":{"fixture":true}}');
 if not exists(select 1 from public.mayfaire_preferences where user_id=auth.uid() and preferences->'shows'->>'channel'='whatnot' and preferences->'intake'->>'test'='fixture' and shows_version=1) then raise exception 'Other settings overwrote show plan'; end if;
 perform public.merchant_save_shows('b7000000-0000-0000-0000-000000000001',1,'{"channel":"ebay"}','e7000000-0000-0000-0000-000000000003');
 if not exists(select 1 from public.mayfaire_preferences where user_id=auth.uid() and preferences->'publishing'->>'fixture'='true' and preferences->'intake'->>'test'='fixture' and shows_version=2) then raise exception 'Show save lost unrelated settings'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"a7000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
do $$ begin
 if exists(select 1 from public.mayfaire_preferences where workspace_id='b7000000-0000-0000-0000-000000000001') then raise exception 'Other user shows exposed'; end if;
 begin
 perform public.merchant_save_shows('b7000000-0000-0000-0000-000000000001',0,'{}','e7000000-0000-0000-0000-000000000004');
 raise exception 'Nonmember save accepted';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 if has_function_privilege(current_user,'public.merchant_save_shows(uuid,bigint,jsonb,uuid)','EXECUTE') or has_function_privilege(current_user,'public.merchant_save_preferences(uuid,jsonb)','EXECUTE') then raise exception 'Anonymous settings RPC exposed'; end if;
end $$;
reset role;
rollback;
