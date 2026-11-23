-- Workspace-scoped saved visual OBS overlays. Applied to Merchant's Corner.
create table if not exists public.studio_overlay_layouts(
 workspace_id uuid primary key references public.workspaces(id) on delete cascade,
 config jsonb not null check(jsonb_typeof(config)='object' and pg_column_size(config)<=131072),
 updated_by uuid not null references auth.users(id),
 updated_at timestamptz not null default now()
);
alter table public.studio_overlay_layouts enable row level security;
revoke all on public.studio_overlay_layouts from public,anon,authenticated;
grant select,insert on public.studio_overlay_layouts to authenticated;
grant update(config,updated_by,updated_at) on public.studio_overlay_layouts to authenticated;
create policy studio_overlay_read on public.studio_overlay_layouts for select to authenticated using(
 exists(select 1 from public.workspace_members m where m.workspace_id=studio_overlay_layouts.workspace_id and m.user_id=(select auth.uid()))
);
create policy studio_overlay_insert on public.studio_overlay_layouts for insert to authenticated with check(
 updated_by=(select auth.uid()) and exists(select 1 from public.workspace_members m where m.workspace_id=studio_overlay_layouts.workspace_id and m.user_id=(select auth.uid()))
);
create policy studio_overlay_update on public.studio_overlay_layouts for update to authenticated
 using(exists(select 1 from public.workspace_members m where m.workspace_id=studio_overlay_layouts.workspace_id and m.user_id=(select auth.uid())))
 with check(updated_by=(select auth.uid()) and exists(select 1 from public.workspace_members m where m.workspace_id=studio_overlay_layouts.workspace_id and m.user_id=(select auth.uid())));
