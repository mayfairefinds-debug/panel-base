-- Destination-only, self-contained test. Every fixture and broadcast rolls back.
begin;
insert into auth.users(id,email_confirmed_at,is_anonymous) values('a7100000-0000-0000-0000-000000000001',now(),false),('a7100000-0000-0000-0000-000000000002',now(),false);
insert into auth.sessions(id,user_id,created_at) values('d7100000-0000-0000-0000-000000000001','a7100000-0000-0000-0000-000000000001',now()),('d7100000-0000-0000-0000-000000000002','a7100000-0000-0000-0000-000000000002',now());
insert into public.workspaces(id,name) values('b7100000-0000-0000-0000-000000000001','Cache event fixture');
insert into public.workspace_members(workspace_id,user_id,role) values('b7100000-0000-0000-0000-000000000001','a7100000-0000-0000-0000-000000000001','owner');
insert into public.inventory_items(id,workspace_id,title,status,quantity,currency_code,intake_cost_minor) values('c7100000-0000-0000-0000-000000000001','b7100000-0000-0000-0000-000000000001','PRIVATE TEST TITLE','queued',1,'USD',100);
do $$ declare payload jsonb;n integer;begin
 select m.payload into payload from realtime.messages m where m.topic='inventory:b7100000-0000-0000-0000-000000000001:d7100000-0000-0000-0000-000000000001' order by m.inserted_at desc limit 1;
 if payload is null or payload->>'id'<>'c7100000-0000-0000-0000-000000000001' or payload::text like '%PRIVATE%' or (select count(*) from jsonb_object_keys(payload))<>3 then raise exception 'Event contains private data or is missing';end if;
 if exists(select 1 from realtime.messages where topic='inventory:b7100000-0000-0000-0000-000000000001:d7100000-0000-0000-0000-000000000002') then raise exception 'Nonmember received event';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a7100000-0000-0000-0000-000000000001","role":"authenticated","session_id":"d7100000-0000-0000-0000-000000000001"}',true);
do $$ begin
 if not account_private.inventory_events_allowed('inventory:b7100000-0000-0000-0000-000000000001:d7100000-0000-0000-0000-000000000001') then raise exception 'Own event scope denied';end if;
 if account_private.inventory_events_allowed('inventory:b7100000-0000-0000-0000-000000000001:d7100000-0000-0000-0000-000000000002') or account_private.inventory_events_allowed('inventory:b7100000-0000-0000-0000-000000000002:d7100000-0000-0000-0000-000000000001') then raise exception 'Foreign session/workspace allowed';end if;
end $$;
select set_config('request.jwt.claims','{"sub":"a7100000-0000-0000-0000-000000000001","role":"authenticated"}',true);
do $$ begin if account_private.inventory_events_allowed('inventory:b7100000-0000-0000-0000-000000000001:d7100000-0000-0000-0000-000000000001') then raise exception 'Missing session allowed';end if;end $$;
reset role;
delete from auth.sessions where id='d7100000-0000-0000-0000-000000000001';
update public.inventory_items set title='PRIVATE CHANGED' where id='c7100000-0000-0000-0000-000000000001';
do $$ begin if (select count(*) from realtime.messages where topic='inventory:b7100000-0000-0000-0000-000000000001:d7100000-0000-0000-0000-000000000001')<>1 then raise exception 'Revoked session received event';end if;end $$;
select 'inventory cache event isolation passed' result;
rollback;
