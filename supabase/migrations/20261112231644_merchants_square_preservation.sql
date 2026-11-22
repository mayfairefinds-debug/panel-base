-- Private preservation evidence, separate from active application state.
create schema merchant_private;
revoke all on schema merchant_private from public, anon, authenticated;
grant usage on schema merchant_private to service_role;

create table merchant_private.import_runs (
  id uuid primary key default gen_random_uuid(),
  source_project text not null check (source_project ~ '^[a-z]{20}$'),
  source_workspace_id uuid not null,
  target_workspace_id uuid not null references public.workspaces(id) on delete restrict,
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  identity_map jsonb not null check (jsonb_typeof(identity_map) = 'object'),
  status text not null default 'preparing' check (status in ('preparing','archived','files_verified','imported')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index import_runs_workspace on merchant_private.import_runs(target_workspace_id);
create index import_runs_owner on merchant_private.import_runs(owner_user_id);

create table merchant_private.source_manifests (
  import_id uuid not null references merchant_private.import_runs(id) on delete restrict,
  relation text not null,
  records integer not null check (records >= 0),
  bytes bigint not null check (bytes >= 0),
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  primary key(import_id,relation)
);
create table merchant_private.source_records (
  import_id uuid not null,
  relation text not null,
  ordinal integer not null check (ordinal > 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  sha256 text not null check (sha256 = encode(sha256(convert_to(payload::text,'UTF8')),'hex')),
  primary key(import_id,relation,ordinal),
  foreign key(import_id,relation) references merchant_private.source_manifests(import_id,relation) on delete restrict
);
create table merchant_private.file_verifications (
  import_id uuid not null references merchant_private.import_runs(id) on delete restrict,
  bucket_id text not null,
  name text not null,
  bytes bigint not null check (bytes >= 0),
  source_sha256 text not null check (source_sha256 ~ '^[a-f0-9]{64}$'),
  target_sha256 text not null check (target_sha256 = source_sha256),
  verified_at timestamptz not null default now(),
  primary key(import_id,bucket_id,name)
);
alter table merchant_private.import_runs enable row level security;
alter table merchant_private.source_manifests enable row level security;
alter table merchant_private.source_records enable row level security;
alter table merchant_private.file_verifications enable row level security;
revoke all on all tables in schema merchant_private from public,anon,authenticated,service_role;
grant select,insert,update on merchant_private.import_runs to service_role;
grant select,insert on merchant_private.source_manifests,merchant_private.source_records,merchant_private.file_verifications to service_role;

-- Preserve attribution and derivatives without scheduling live research or granting rewards.
alter table public.inventory_photos add column ai_storage_key text;
alter table public.item_pricing_records
  add column actor_user_id uuid references auth.users(id) on delete restrict,
  add column source_actor_user_id uuid,
  add column research_job_id uuid,
  add column research_attempt integer;
create index item_pricing_records_actor on public.item_pricing_records(actor_user_id);

insert into storage.buckets(id,name,public) values
 ('inventory-originals','inventory-originals',false),('business-logos','business-logos',false);
create policy merchant_workspace_files on storage.objects for select to authenticated
using (
  bucket_id in ('inventory-originals','business-logos')
  and split_part(name,'/',1) in (
    select workspace_id::text from public.workspace_members where user_id=(select auth.uid())
  )
);
