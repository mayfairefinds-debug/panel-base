-- Execute against the NEW project only. Everything, including auth fixtures, rolls back.
-- Historical SELECT-only foundation test. After intake migration, use intake-research.sql
-- for the expanded member-write/worker/private-preference contract instead.
begin;
insert into auth.users (id) values
  ('a0000000-0000-0000-0000-000000000001'),
  ('a0000000-0000-0000-0000-000000000002'),
  ('a0000000-0000-0000-0000-000000000003');
insert into public.workspaces (id, name) values
  ('b0000000-0000-0000-0000-000000000001', 'Isolation fixture A'),
  ('b0000000-0000-0000-0000-000000000002', 'Isolation fixture B');
insert into public.workspace_members (workspace_id, user_id, role) values
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002', 'owner');
insert into public.inventory_items (id, workspace_id, title, status, quantity, currency_code, intake_cost_minor, version) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Fixture A', 'draft', 1, 'USD', 0, 1),
  ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 'Fixture B', 'draft', 1, 'USD', 0, 1);
insert into public.inventory_photos (id, workspace_id, item_id, storage_key, mime_type, upload_status)
select ('d0000000-0000-0000-0000-00000000000' || n)::uuid,
  ('b0000000-0000-0000-0000-00000000000' || n)::uuid,
  ('c0000000-0000-0000-0000-00000000000' || n)::uuid,
  'b0000000-0000-0000-0000-00000000000' || n || '/c0000000-0000-0000-0000-00000000000' || n || '/d0000000-0000-0000-0000-00000000000' || n || '/fixture.jpg',
  'image/jpeg', 'uploaded' from generate_series(1, 2) as n;
insert into public.item_pricing_records (workspace_id, item_id, event_type, item_version, snapshot, captured_at, capture_version)
select workspace_id, id, 'fixture', 1, '{}', now(), 1 from public.inventory_items
where id in ('c0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002');

-- Tenant consistency is enforced even for trusted imports.
do $$ begin
  begin
    insert into public.item_pricing_records (workspace_id, item_id, event_type, item_version, snapshot, captured_at, capture_version)
    values ('b0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'fixture', 1, '{}', now(), 1);
    raise exception 'Cross-workspace history was accepted';
  exception when foreign_key_violation then null; end;
  begin
    insert into public.inventory_photos (id, workspace_id, item_id, storage_key, mime_type, upload_status)
    values ('d0000000-0000-0000-0000-000000000099', 'b0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001',
      'b0000000-0000-0000-0000-000000000002/c0000000-0000-0000-0000-000000000001/d0000000-0000-0000-0000-000000000099/fixture.jpg', 'image/jpeg', 'uploaded');
    raise exception 'Cross-workspace photo was accepted';
  exception when foreign_key_violation then null; end;
  begin
    insert into public.inventory_photos (workspace_id, item_id, storage_key, mime_type, upload_status)
    values ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'foreign/path', 'image/jpeg', 'uploaded');
    raise exception 'Invalid storage prefix was accepted';
  exception when check_violation then null; end;
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
do $$ declare t text; n integer; begin
  foreach t in array array['workspaces','workspace_members','inventory_items','inventory_photos','item_pricing_records'] loop
    execute format('select count(*) from public.%I', t) into n;
    if n <> 1 then raise exception 'Member A could not read exactly its own row from %', t; end if;
  end loop;
end $$;
do $$ declare t text; begin
  foreach t in array array['workspaces','workspace_members','inventory_items','inventory_photos','item_pricing_records'] loop
    if has_table_privilege(current_user, 'public.' || t, 'INSERT') or has_table_privilege(current_user, 'public.' || t, 'UPDATE')
      or has_table_privilege(current_user, 'public.' || t, 'DELETE') or has_table_privilege(current_user, 'public.' || t, 'TRUNCATE')
    then raise exception 'Unexpected write privilege for %', t; end if;
  end loop;
  if exists (select 1 from public.inventory_items where workspace_id = 'b0000000-0000-0000-0000-000000000002')
    then raise exception 'Workspace selector bypassed isolation'; end if;
  begin
    insert into public.workspace_members (workspace_id, user_id, role)
    values ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'owner');
    raise exception 'Self-enrollment was accepted';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
do $$ begin
  if (select count(*) from public.inventory_items) <> 1 or not exists
    (select 1 from public.inventory_items where id = 'c0000000-0000-0000-0000-000000000002')
    then raise exception 'Member B isolation failed'; end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
do $$ declare t text; n integer; begin
  foreach t in array array['workspaces','workspace_members','inventory_items','inventory_photos','item_pricing_records'] loop
    execute format('select count(*) from public.%I', t) into n;
    if n <> 0 then raise exception 'Non-member read %', t; end if;
  end loop;
end $$;

reset role;
delete from public.workspace_members where user_id = 'a0000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
do $$ begin
  if exists (select 1 from public.inventory_items) or exists (select 1 from public.inventory_photos)
    or exists (select 1 from public.item_pricing_records) or exists (select 1 from public.workspaces)
    then raise exception 'Revoked member retained access'; end if;
end $$;
select set_config('request.jwt.claims', '{}', true);
do $$ begin
  if exists (select 1 from public.inventory_items) then raise exception 'Missing identity read inventory'; end if;
end $$;
set local role anon;
do $$ declare t text; begin
  foreach t in array array['workspaces','workspace_members','inventory_items','inventory_photos','item_pricing_records'] loop
    if has_table_privilege(current_user, 'public.' || t, 'SELECT') then raise exception 'Anonymous read granted on %', t; end if;
  end loop;
  begin
    perform 1 from public.inventory_items;
    raise exception 'Anonymous inventory query succeeded';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
