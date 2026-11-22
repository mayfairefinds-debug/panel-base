-- Merchant's Square: authenticated reads only. Provisioning/imports stay trusted.
-- This migration never references or modifies the source project.
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  role text not null check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_workspace on public.workspace_members (user_id, workspace_id);

create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  title text,
  listing_title text,
  description text,
  sku text,
  status text not null check (length(status) between 1 and 80),
  brand text,
  model text,
  category text,
  vendor text,
  product_type text,
  tags text[] not null default '{}',
  research_summary text,
  quantity integer not null check (quantity >= 0),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  intake_cost_minor bigint not null check (intake_cost_minor >= 0),
  original_retail_price_minor bigint check (original_retail_price_minor >= 0),
  suggested_price_minor bigint check (suggested_price_minor >= 0),
  approved_price_minor bigint check (approved_price_minor >= 0),
  weight_grams integer check (weight_grams >= 0),
  condition text,
  location_name text,
  location_bin text,
  source_device text,
  inspection_results jsonb not null default '{}' check (jsonb_typeof(inspection_results) = 'object'),
  recommended_tests jsonb not null default '[]' check (jsonb_typeof(recommended_tests) = 'array'),
  version bigint not null check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (workspace_id, id),
  unique (workspace_id, sku)
);
create index inventory_items_workspace_created on public.inventory_items (workspace_id, created_at desc, id desc);

create table public.inventory_photos (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  item_id uuid not null,
  storage_key text not null,
  original_filename text,
  mime_type text not null,
  byte_size bigint check (byte_size > 0),
  checksum_sha256 text check (checksum_sha256 ~ '^[A-Fa-f0-9]{64}$'),
  captured_at timestamptz,
  sort_order integer not null default 0,
  upload_status text not null,
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  foreign key (workspace_id, item_id) references public.inventory_items(workspace_id, id) on delete restrict,
  unique (workspace_id, storage_key),
  check (starts_with(storage_key, workspace_id::text || '/' || item_id::text || '/' || id::text || '/'))
);
create index inventory_photos_workspace_item on public.inventory_photos (workspace_id, item_id, sort_order, id);

create table public.item_pricing_records (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  item_id uuid not null,
  event_type text not null,
  source_key text,
  item_version bigint not null check (item_version > 0),
  snapshot jsonb not null,
  research jsonb,
  captured_at timestamptz not null,
  capture_version integer not null check (capture_version > 0),
  foreign key (workspace_id, item_id) references public.inventory_items(workspace_id, id) on delete restrict
);
create index item_pricing_records_workspace_item on public.item_pricing_records (workspace_id, item_id, captured_at desc, id);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.inventory_items enable row level security;
alter table public.inventory_photos enable row level security;
alter table public.item_pricing_records enable row level security;

-- Membership reads do not recurse through another membership policy.
create policy own_memberships on public.workspace_members for select to authenticated
  using (user_id = (select auth.uid()));
create policy member_workspaces on public.workspaces for select to authenticated
  using (id in (select workspace_id from public.workspace_members where user_id = (select auth.uid())));
create policy member_inventory on public.inventory_items for select to authenticated
  using (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid())));
create policy member_photos on public.inventory_photos for select to authenticated
  using (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid())));
create policy member_pricing on public.item_pricing_records for select to authenticated
  using (workspace_id in (select workspace_id from public.workspace_members where user_id = (select auth.uid())));

revoke all on public.workspaces, public.workspace_members, public.inventory_items,
  public.inventory_photos, public.item_pricing_records from public, anon, authenticated;
grant usage on schema public to authenticated, service_role;
grant select on public.workspaces, public.workspace_members, public.inventory_items,
  public.inventory_photos, public.item_pricing_records to authenticated;
grant all on public.workspaces, public.workspace_members, public.inventory_items,
  public.inventory_photos, public.item_pricing_records to service_role;

-- No public functions, write policies, signup triggers, storage bucket, or grants.
