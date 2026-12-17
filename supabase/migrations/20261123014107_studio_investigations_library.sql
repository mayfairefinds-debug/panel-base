-- Applied to Merchant's Corner on 2026-11-23 as migration 20261123014107.
-- Separate Studio episodes and templates. No modifications to auction Shows.
create table if not exists public.studio_investigations (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 created_by uuid not null references auth.users(id),
 title text not null default '',
 item_type text not null default 'other' check (item_type in ('ring','necklace','bracelet','brooch','loose-stone','other')),
 is_template boolean not null default false,
 sort_order integer not null default 0,
 episode jsonb not null default '{}'::jsonb check (jsonb_typeof(episode)='object' and pg_column_size(episode)<=131072),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint studio_title_length check (char_length(title)<=150)
);
create index if not exists studio_investigations_workspace_idx on public.studio_investigations(workspace_id,is_template,sort_order,updated_at desc);
alter table public.studio_investigations enable row level security;
revoke all on table public.studio_investigations from PUBLIC, anon, authenticated;
grant select,insert,update,delete on table public.studio_investigations to authenticated;
create policy studio_member_read on public.studio_investigations for select to authenticated
 using (exists (select 1 from public.workspace_members m where m.workspace_id=studio_investigations.workspace_id and m.user_id=(select auth.uid())));
create policy studio_member_insert on public.studio_investigations for insert to authenticated
 with check (created_by=(select auth.uid()) and exists (select 1 from public.workspace_members m where m.workspace_id=studio_investigations.workspace_id and m.user_id=(select auth.uid())));
create policy studio_member_update on public.studio_investigations for update to authenticated
 using (exists (select 1 from public.workspace_members m where m.workspace_id=studio_investigations.workspace_id and m.user_id=(select auth.uid())))
 with check (exists (select 1 from public.workspace_members m where m.workspace_id=studio_investigations.workspace_id and m.user_id=(select auth.uid())));
create policy studio_member_delete on public.studio_investigations for delete to authenticated
 using (exists (select 1 from public.workspace_members m where m.workspace_id=studio_investigations.workspace_id and m.user_id=(select auth.uid())));
