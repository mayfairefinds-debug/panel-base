-- Append inside a transaction after the two commercial migrations. Always roll back.
insert into auth.users(id,email_confirmed_at,is_anonymous) values
 ('a9600000-0000-0000-0000-000000000001',now(),false),('a9600000-0000-0000-0000-000000000002',now(),false);
insert into auth.sessions(id,user_id,created_at) values
 ('d9600000-0000-0000-0000-000000000001','a9600000-0000-0000-0000-000000000001',now()),
 ('d9600000-0000-0000-0000-000000000002','a9600000-0000-0000-0000-000000000002',now());
insert into public.workspaces(id,name) values('b9600000-0000-0000-0000-000000000001','Token fixture');
insert into public.workspace_members(workspace_id,user_id,role) values('b9600000-0000-0000-0000-000000000001','a9600000-0000-0000-0000-000000000001','owner');
insert into public.inventory_items(id,workspace_id,title,status,quantity,currency_code,intake_cost_minor)
values('c9600000-0000-0000-0000-000000000001','b9600000-0000-0000-0000-000000000001','Token fixture','queued',1,'USD',100);
update billing_private.settings set enabled=true;
set local role service_role;
select public.merchant_token_reward('a9600000-0000-0000-0000-000000000001',2,'fixture:verified-help');
select public.merchant_token_reward('a9600000-0000-0000-0000-000000000001',2,'fixture:verified-help');
do $$declare j uuid;n integer;bal bigint;begin
 if (select balance from billing_private.wallets where user_id='a9600000-0000-0000-0000-000000000001')<>2 then raise exception 'Duplicate reward grant';end if;
 for n in 1..4 loop
  insert into public.research_jobs(workspace_id,item_id,job_type,status,idempotency_key,requested_by,requested_session_id)
  values('b9600000-0000-0000-0000-000000000001','c9600000-0000-0000-0000-000000000001','identify','queued','token-fixture:'||n,
   'a9600000-0000-0000-0000-000000000001','d9600000-0000-0000-0000-000000000001') returning id into j;
  update public.research_jobs set status='running' where id=j;
  perform public.merchant_validate_research_credit(j);
  -- First technical failure releases the reservation; same job retries without charging twice.
  if n=1 then
   update public.research_jobs set status='failed' where id=j;
   if (select balance from billing_private.wallets where user_id='a9600000-0000-0000-0000-000000000001')<>2 then raise exception 'Failure did not release token';end if;
   update public.research_jobs set status='queued' where id=j;
   update public.research_jobs set status='running' where id=j;
  end if;
  update public.research_jobs set status='succeeded' where id=j;
  update public.research_jobs set status='succeeded' where id=j;
  select balance into bal from billing_private.wallets where user_id='a9600000-0000-0000-0000-000000000001';
  if bal<>2-ceil(n/2.0)::integer then raise exception 'Wrong pair price at run %: %',n,bal;end if;
 end loop;
 if (select held from billing_private.wallets where user_id='a9600000-0000-0000-0000-000000000001')<>0 then raise exception 'Held balance leaked';end if;
 if (select successful_runs from billing_private.item_access where user_id='a9600000-0000-0000-0000-000000000001')<>4 then raise exception 'Duplicate completion counted twice';end if;
 begin
  insert into public.research_jobs(workspace_id,item_id,job_type,status,idempotency_key,requested_by,requested_session_id)
  values('b9600000-0000-0000-0000-000000000001','c9600000-0000-0000-0000-000000000001','identify','queued','token-fixture:empty',
  'a9600000-0000-0000-0000-000000000001','d9600000-0000-0000-0000-000000000001');
  raise exception 'Zero balance allowed paid job';exception when sqlstate 'P0402' then null;end;
 begin
  insert into public.research_jobs(workspace_id,item_id,job_type,status,idempotency_key,requested_by,requested_session_id)
  values('b9600000-0000-0000-0000-000000000001','c9600000-0000-0000-0000-000000000001','identify','queued','token-fixture:outsider',
  'a9600000-0000-0000-0000-000000000002','d9600000-0000-0000-0000-000000000002');
  raise exception 'Outsider submitted paid job';exception when insufficient_privilege then null;end;
end; $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a9600000-0000-0000-0000-000000000001","session_id":"d9600000-0000-0000-0000-000000000001","role":"authenticated"}',true);
do $$declare s jsonb;begin
 s:=public.merchant_token_status();if (s->>'balance')::integer<>0 or (s->>'unlimited')::boolean then raise exception 'Workspace owner became unlimited';end if;
 if has_schema_privilege(current_user,'billing_private','USAGE') then raise exception 'Private wallet exposed';end if;
 begin perform public.merchant_token_reward('a9600000-0000-0000-0000-000000000001',100,'fake');raise exception 'Browser minted reward';exception when insufficient_privilege then null;end;
end; $$;
select set_config('request.jwt.claims','{"sub":"a9600000-0000-0000-0000-000000000002","session_id":"d9600000-0000-0000-0000-000000000002","role":"authenticated"}',true);
do $$begin
 if (public.merchant_token_status()->>'balance')::integer<>0 then raise exception 'Other wallet leaked';end if;
 begin perform public.merchant_token_quote('c9600000-0000-0000-0000-000000000001');raise exception 'Foreign item quote exposed';exception when insufficient_privilege then null;end;
end; $$;
reset role;
set local role service_role;
select public.merchant_connection_save('a9600000-0000-0000-0000-000000000001','b9600000-0000-0000-0000-000000000001','d9600000-0000-0000-0000-000000000001','shopify','gid://shopify/Shop/960','token-fixture.myshopify.com','Token shop','oauth','{}','{"version":"1","iv":"fixture","ciphertext":"fixture"}',0);
insert into billing_private.packs(id,tokens,price_minor,active) values('fixture',10,500,true);
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a9600000-0000-0000-0000-000000000001","session_id":"d9600000-0000-0000-0000-000000000001","role":"authenticated"}',true);
create temporary table token_purchase_fixture as select public.merchant_token_purchase_start('fixture','b9600000-0000-0000-0000-000000000001') as intent;
grant select on token_purchase_fixture to service_role;
do $$declare a jsonb;b jsonb;begin
 select intent into a from token_purchase_fixture;
 b:=public.merchant_token_purchase_start('fixture','b9600000-0000-0000-0000-000000000001');
 if not (a->>'created')::boolean or (b->>'created')::boolean or a->'purchase'->>'id'<>b->'purchase'->>'id' then raise exception 'Duplicate checkout intent';end if;
end; $$;
reset role;
set local role service_role;
do $$declare p jsonb;j uuid;begin
 select intent->'purchase' into p from token_purchase_fixture;
 begin
  perform public.merchant_token_purchase_update((p->>'id')::uuid,'gid://shopify/AppPurchaseOneTime/960','active','other.myshopify.com',10,500);
  raise exception 'Wrong store payment granted';exception when serialization_failure then null;end;
 perform public.merchant_token_purchase_update((p->>'id')::uuid,'gid://shopify/AppPurchaseOneTime/960','active','token-fixture.myshopify.com',10,500);
 perform public.merchant_token_purchase_update((p->>'id')::uuid,'gid://shopify/AppPurchaseOneTime/960','active','token-fixture.myshopify.com',10,500);
 if (select balance from billing_private.wallets where user_id='a9600000-0000-0000-0000-000000000001')<>10 then raise exception 'Payment duplicated tokens';end if;
 -- Holding one item blocks a second concurrent job on the same allowance.
 insert into public.research_jobs(workspace_id,item_id,job_type,status,idempotency_key,requested_by,requested_session_id)
 values('b9600000-0000-0000-0000-000000000001','c9600000-0000-0000-0000-000000000001','identify','queued','token-fixture:held','a9600000-0000-0000-0000-000000000001','d9600000-0000-0000-0000-000000000001') returning id into j;
 begin
  insert into public.research_jobs(workspace_id,item_id,job_type,status,idempotency_key,requested_by,requested_session_id)
  values('b9600000-0000-0000-0000-000000000001','c9600000-0000-0000-0000-000000000001','identify','queued','token-fixture:duplicate','a9600000-0000-0000-0000-000000000001','d9600000-0000-0000-0000-000000000001');
  raise exception 'Two active reservations spent the same rerun';exception when unique_violation then null;end;
 update public.research_jobs set status='failed' where id=j;
end; $$;
reset role;
-- A missing configuration row is not permission to create a payment or run AI.
delete from billing_private.settings;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a9600000-0000-0000-0000-000000000001","session_id":"d9600000-0000-0000-0000-000000000001","role":"authenticated"}',true);
do $$begin
 begin perform public.merchant_token_purchase_start('fixture','b9600000-0000-0000-0000-000000000001');raise exception 'Missing configuration enabled purchase';exception when insufficient_privilege then null;end;
end; $$;
reset role;
set local role service_role;
do $$begin
 begin perform public.merchant_validate_research_credit('e9600000-0000-0000-0000-000000000001');raise exception 'Missing configuration enabled worker';exception when insufficient_privilege then null;end;
end; $$;
reset role;
