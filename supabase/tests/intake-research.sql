-- Run after the intake migration on the destination only. All fixtures roll back.
begin;
insert into auth.users(id) values('a1000000-0000-0000-0000-000000000001'),('a1000000-0000-0000-0000-000000000002');
insert into public.workspaces(id,name) values('b1000000-0000-0000-0000-000000000001','Intake fixture');
insert into public.workspace_members(workspace_id,user_id,role) values('b1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000001','owner');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
insert into public.inventory_items(id,workspace_id,title,status,quantity,currency_code,intake_cost_minor)
values('c1000000-0000-0000-0000-000000000001','b1000000-0000-0000-0000-000000000001','Intake fixture','queued',1,'USD',100);
insert into public.inventory_photos(id,workspace_id,item_id,storage_key,mime_type,upload_status)
values('d1000000-0000-0000-0000-000000000001','b1000000-0000-0000-0000-000000000001','c1000000-0000-0000-0000-000000000001',
'b1000000-0000-0000-0000-000000000001/c1000000-0000-0000-0000-000000000001/d1000000-0000-0000-0000-000000000001/original.jpg','image/jpeg','uploaded');
do $$ declare first_version bigint; begin
  if (select count(*) from public.item_pricing_records where item_id='c1000000-0000-0000-0000-000000000001')<>1 then raise exception 'Intake history missing'; end if;
  select public.right2inv_reorder_photos('b1000000-0000-0000-0000-000000000001','c1000000-0000-0000-0000-000000000001',1,
    array['d1000000-0000-0000-0000-000000000001'::uuid],'e1000000-0000-0000-0000-000000000001') into first_version;
  if first_version<>2 then raise exception 'Version did not advance'; end if;
  if public.right2inv_reorder_photos('b1000000-0000-0000-0000-000000000001','c1000000-0000-0000-0000-000000000001',1,
    array['d1000000-0000-0000-0000-000000000001'::uuid],'e1000000-0000-0000-0000-000000000001')<>2 then raise exception 'Retry was not idempotent'; end if;
  begin
    perform public.right2inv_reorder_photos('b1000000-0000-0000-0000-000000000001','c1000000-0000-0000-0000-000000000001',1,
      array['d1000000-0000-0000-0000-000000000001'::uuid],'e1000000-0000-0000-0000-000000000002');
    raise exception 'Stale version was accepted';
  exception when serialization_failure then null; end;
  begin
    update public.inventory_items set status='published' where id='c1000000-0000-0000-0000-000000000001';
    raise exception 'Client granted publication';
  exception when raise_exception then if sqlerrm='Client granted publication' then raise; end if; end;
  if has_function_privilege(current_user,'public.claim_research_jobs(integer)','execute')
    or has_function_privilege(current_user,'public.commit_ai_research(uuid,uuid,uuid,uuid,jsonb,jsonb,jsonb,bigint)','execute') then raise exception 'Worker RPC exposed'; end if;
end $$;
insert into public.mayfaire_preferences(user_id,workspace_id,preferences)
values('a1000000-0000-0000-0000-000000000001','b1000000-0000-0000-0000-000000000001','{"intake":{"types":{"custom":[{"label":"Earrings"}]}}}');
insert into public.workspace_preferences(workspace_id,preferences)
values('b1000000-0000-0000-0000-000000000001','{"defaults":{"cost":"1"}}');
select set_config('request.jwt.claims','{"sub":"a1000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
do $$ begin
  if exists(select 1 from public.mayfaire_preferences) then raise exception 'Other user preferences exposed'; end if;
  if exists(select 1 from public.inventory_items where id='c1000000-0000-0000-0000-000000000001') then raise exception 'Other workspace exposed'; end if;
  begin
    insert into public.mayfaire_preferences(user_id,workspace_id,preferences) values('a1000000-0000-0000-0000-000000000001','b1000000-0000-0000-0000-000000000001','{}');
    raise exception 'Other user preference update accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Members inherit company defaults but only read/write their own personal row.
insert into public.workspace_members(workspace_id,user_id,role) values('b1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000002','member');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
insert into public.mayfaire_preferences(user_id,workspace_id,preferences) values('a1000000-0000-0000-0000-000000000002','b1000000-0000-0000-0000-000000000001','{"defaults":{"cost":"2"}}');
update public.workspace_preferences set preferences='{"defaults":{"cost":"999"}}' where workspace_id='b1000000-0000-0000-0000-000000000001';
do $$ begin
  if (select count(*) from public.mayfaire_preferences)<>1 then raise exception 'Another user preference exposed'; end if;
  if not exists(select 1 from public.workspace_preferences where preferences->'defaults'->>'cost'='1') then raise exception 'Member changed company defaults'; end if;
end $$;
reset role;
-- A synthetic service-only job checks the exact commit protocol without any AI call.
insert into public.research_jobs(id,workspace_id,item_id,job_type,idempotency_key,status,requested_by)
values('e1000000-0000-0000-0000-000000000003','b1000000-0000-0000-0000-000000000001','c1000000-0000-0000-0000-000000000001','identify','fixture-job','queued','a1000000-0000-0000-0000-000000000001');
set local role service_role;
do $$ begin
  if (select count(*) from public.claim_research_jobs(1))<>1 then raise exception 'Job was not claimed'; end if;
  perform public.commit_ai_research('b1000000-0000-0000-0000-000000000001','c1000000-0000-0000-0000-000000000001',
    'e1000000-0000-0000-0000-000000000003','a1000000-0000-0000-0000-000000000001',
    '{"title":"Fixture result","listing_title":"Fixture result","description":"Fixture only","tags":[],"recommended_tests":[]}', '[]','[]',500);
  if not exists(select 1 from public.inventory_items where id='c1000000-0000-0000-0000-000000000001' and status='ready_for_review' and suggested_price_minor=500)
    or not exists(select 1 from public.item_pricing_records where item_id='c1000000-0000-0000-0000-000000000001' and event_type='research_completed')
    then raise exception 'Research commit/evidence failed'; end if;
end $$;
reset role;
rollback;
