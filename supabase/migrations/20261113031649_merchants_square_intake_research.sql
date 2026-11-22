-- Existing Right2Inv intake/research contracts, moved to Merchant's Corner.
-- Historical jobs remain in the private archive and are never replayed here.
create table public.mayfaire_preferences (
  user_id uuid not null references auth.users(id) on delete restrict,
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  preferences jsonb not null check (jsonb_typeof(preferences)='object'),
  primary key(user_id,workspace_id)
);
create table public.workspace_preferences (
  workspace_id uuid primary key references public.workspaces(id) on delete restrict,
  preferences jsonb not null default '{}' check (jsonb_typeof(preferences)='object'),
  version bigint not null default 1 check(version>0)
);
create table public.research_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  item_id uuid not null,
  job_type text not null,
  status text not null default 'queued' check(status in ('queued','running','succeeded','failed')),
  idempotency_key text not null,
  attempt_count integer not null default 0 check(attempt_count>=0),
  queued_at timestamptz not null default now(),
  started_at timestamptz, completed_at timestamptz, lease_expires_at timestamptz,
  last_error_code text, last_error_message text,
  requested_by uuid references auth.users(id) on delete restrict,
  unique(workspace_id,idempotency_key), unique(workspace_id,id),
  foreign key(workspace_id,item_id) references public.inventory_items(workspace_id,id) on delete restrict
);
create index research_jobs_claimable on public.research_jobs(status,queued_at,id);
create index research_jobs_workspace_item on public.research_jobs(workspace_id,item_id);
create index research_jobs_requester on public.research_jobs(requested_by);
create table public.research_results (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null, item_id uuid not null,
  field_name text not null, suggested_value jsonb not null,
  confidence numeric(5,4), rationale text, provider text, model text,
  created_at timestamptz not null default now(), reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete restrict, source_reviewed_by uuid,
  unique(workspace_id,id),
  foreign key(workspace_id,item_id) references public.inventory_items(workspace_id,id) on delete restrict
);
create index research_results_workspace_item on public.research_results(workspace_id,item_id);
create index research_results_reviewer on public.research_results(reviewed_by);
create table public.research_sources (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null, research_result_id uuid not null,
  source_url text not null, source_title text, source_type text,
  observed_price_minor bigint, currency_code char(3), condition text,
  observed_at timestamptz, notes text, created_at timestamptz not null default now(),
  foreign key(workspace_id,research_result_id) references public.research_results(workspace_id,id) on delete cascade
);
create index research_sources_workspace_result on public.research_sources(workspace_id,research_result_id);
create table public.ai_usage_events (
  response_id text primary key, workspace_id uuid not null, item_id uuid not null,
  job_id uuid not null, requested_by uuid not null references auth.users(id) on delete restrict,
  model text not null, input_tokens bigint not null, cached_tokens bigint not null,
  output_tokens bigint not null, web_search_calls integer not null,
  estimated_cost_usd numeric(20,8), pricing_basis text not null,
  created_at timestamptz not null default now(),
  foreign key(workspace_id,item_id) references public.inventory_items(workspace_id,id) on delete restrict,
  foreign key(workspace_id,job_id) references public.research_jobs(workspace_id,id) on delete restrict
);
create index ai_usage_events_workspace_item on public.ai_usage_events(workspace_id,item_id);
create index ai_usage_events_workspace_job on public.ai_usage_events(workspace_id,job_id);
create index ai_usage_events_requester on public.ai_usage_events(requested_by);
create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null, item_id uuid not null,
  actor_user_id uuid references auth.users(id) on delete restrict,
  event_type text not null, before_json jsonb, after_json jsonb,
  created_at timestamptz not null default now(),
  foreign key(workspace_id,item_id) references public.inventory_items(workspace_id,id) on delete restrict
);
create index audit_events_workspace_item on public.audit_events(workspace_id,item_id);
create index audit_events_actor on public.audit_events(actor_user_id);

-- Schema compatibility for the original version trigger and intake POST defaults.
alter table public.inventory_items
  add column shopify_available_quantity integer,
  add column shopify_stock_tracked boolean not null default false,
  add column shopify_stock_checked_at timestamptz,
  alter column version set default 1;
alter table public.item_pricing_records
  alter column id set default gen_random_uuid(),
  alter column captured_at set default now(),
  alter column capture_version set default 1;
create unique index item_pricing_records_source_key on public.item_pricing_records(workspace_id,item_id,source_key);
alter table public.inventory_photos add constraint photo_ai_workspace_prefix
  check(ai_storage_key is null or starts_with(ai_storage_key,workspace_id::text||'/'||item_id::text||'/'||id::text||'/'));

-- Membership is checked directly, never through editable metadata or a definer helper.
do $$ declare t text; begin
  foreach t in array array['mayfaire_preferences','workspace_preferences','research_jobs','research_results','research_sources','ai_usage_events','audit_events'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant all on public.%I to service_role',t);
    execute format('grant select on public.%I to authenticated',t);
    if t<>'mayfaire_preferences' then
      execute format('create policy member_read on public.%I for select to authenticated using (workspace_id in (select workspace_id from public.workspace_members where user_id=(select auth.uid())))',t);
    end if;
  end loop;
end $$;
grant insert,update on public.mayfaire_preferences to authenticated;
create policy own_preferences_read on public.mayfaire_preferences for select to authenticated
using(user_id=(select auth.uid()) and workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())));
create policy own_preferences_insert on public.mayfaire_preferences for insert to authenticated
with check(user_id=(select auth.uid()) and workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())));
create policy own_preferences_update on public.mayfaire_preferences for update to authenticated
using(user_id=(select auth.uid()) and workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())))
with check(user_id=(select auth.uid()) and workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())));
grant insert,update on public.workspace_preferences to authenticated;
create policy company_defaults_insert on public.workspace_preferences for insert to authenticated
with check(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid()) and role in('owner','admin')));
create policy company_defaults_update on public.workspace_preferences for update to authenticated
using(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid()) and role in('owner','admin')))
with check(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid()) and role in('owner','admin')));

-- The source app permits inventory entry and review by every workspace member.
grant insert,update on public.inventory_items,public.inventory_photos to authenticated;
create policy member_inventory_insert on public.inventory_items for insert to authenticated
with check(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())));
create policy member_inventory_update on public.inventory_items for update to authenticated
using(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())))
with check(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())));
create policy member_photo_insert on public.inventory_photos for insert to authenticated
with check(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())));
create policy member_photo_update on public.inventory_photos for update to authenticated
using(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())))
with check(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())));
create policy merchant_photo_upload on storage.objects for insert to authenticated
with check(bucket_id='inventory-originals' and exists(select 1 from public.inventory_items i
  where i.workspace_id::text=split_part(name,'/',1) and i.id::text=split_part(name,'/',2)
  and i.status in('queued','attention','ready_for_review')));
create policy merchant_photo_replace on storage.objects for update to authenticated
using(bucket_id='inventory-originals' and exists(select 1 from public.inventory_items i
  where i.workspace_id::text=split_part(name,'/',1) and i.id::text=split_part(name,'/',2)
  and i.status in('queued','attention','ready_for_review')))
with check(bucket_id='inventory-originals' and exists(select 1 from public.inventory_items i
  where i.workspace_id::text=split_part(name,'/',1) and i.id::text=split_part(name,'/',2)
  and i.status in('queued','attention','ready_for_review')));

-- Source function bodies retain version, evidence, retry and photo-order behavior.
CREATE OR REPLACE FUNCTION public.bump_inventory_item_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if current_user = 'authenticated' then
    if tg_op = 'INSERT' then
      if new.status <> 'queued' or new.version <> 1 then raise exception 'New items must start queued at version 1'; end if;
      if new.shopify_available_quantity is not null or new.shopify_stock_tracked or new.shopify_stock_checked_at is not null then raise exception 'Only the backend may set Shopify stock snapshots'; end if;
    else
      if new.shopify_available_quantity is distinct from old.shopify_available_quantity or new.shopify_stock_tracked is distinct from old.shopify_stock_tracked or new.shopify_stock_checked_at is distinct from old.shopify_stock_checked_at then raise exception 'Only the backend may update Shopify stock snapshots'; end if;
      if old.status = 'published' and new.quantity is distinct from old.quantity then raise exception 'Manage stock quantities in Shopify after publication'; end if;
      if new.status is distinct from old.status and not (
        (new.status = 'archived' and old.status in ('ready_for_review','attention','draft','published')) or
        (old.status = 'queued' and new.status in ('identifying','attention')) or
        (old.status = 'identifying' and new.status in ('researching','attention')) or
        (old.status = 'researching' and new.status in ('preparing_listing','attention')) or
        (old.status = 'preparing_listing' and new.status in ('ready_for_review','attention')) or
        (old.status = 'ready_for_review' and new.status in ('preparing_listing','attention')) or
        (old.status = 'attention' and new.status = 'queued')
      ) then raise exception 'Invalid inventory status transition from % to %', old.status, new.status; end if;
    end if;
  end if;
  if tg_op = 'UPDATE' then
    if new.workspace_id is distinct from old.workspace_id or new.id is distinct from old.id then raise exception 'Inventory identity cannot be changed'; end if;
    if new.version is distinct from old.version then raise exception 'Versions are managed by the database'; end if;
    if old.status = 'archived' and new.status <> 'archived' then raise exception 'Deleted inventory cannot be reactivated by background work'; end if;
    -- Stock observations must not reorder cards or conflict with unrelated price/bin edits.
    if (to_jsonb(new) - array['shopify_available_quantity','shopify_stock_tracked','shopify_stock_checked_at']) =
       (to_jsonb(old) - array['shopify_available_quantity','shopify_stock_tracked','shopify_stock_checked_at']) then
      new.version := old.version;
      new.updated_at := old.updated_at;
    else
      new.version := old.version + 1;
      new.updated_at := now();
    end if;
  else new.version := 1;
  end if;
  if new.status = 'archived' then new.archived_at := coalesce(new.archived_at, now()); end if;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION merchant_private.pricing_snapshot(i inventory_items)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object('title',i.title,'listing_title',i.listing_title,'description',i.description,'condition',i.condition,
    'status',i.status,'currency_code',i.currency_code,'suggested_price_minor',i.suggested_price_minor,
    'approved_price_minor',i.approved_price_minor,'intake_cost_minor',i.intake_cost_minor,'quantity',i.quantity,
    'category',i.category,'product_type',i.product_type,'brand',i.brand,'model',i.model,'tags',i.tags,
    'inspection_results',i.inspection_results,'recommended_tests',i.recommended_tests,'research_summary',i.research_summary,
    'weight_grams',i.weight_grams,'location_bin',i.location_bin,'sku',i.sku,'inventory_created_at',i.created_at,
    'source_kind',coalesce(i.inspection_results->'pricing_details'->>'origin','unknown'));
$function$
;
CREATE OR REPLACE FUNCTION merchant_private.pricing_research_evidence(w uuid, item uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('sources',
    (select coalesce(jsonb_agg(to_jsonb(s) order by s.id),'[]'::jsonb) from public.research_sources s
     where s.workspace_id=w and s.research_result_id=r.id)) order by r.created_at,r.id),'[]'::jsonb)
  from public.research_results r where r.workspace_id=w and r.item_id=item;
$function$
;
CREATE OR REPLACE FUNCTION merchant_private.capture_inventory_pricing_record()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare kind text; before_snapshot jsonb; after_snapshot jsonb;
begin
  after_snapshot := merchant_private.pricing_snapshot(new);
  if tg_op='INSERT' then kind:='intake';
  else
    before_snapshot:=merchant_private.pricing_snapshot(old);
    if new.status='published' and old.status is distinct from 'published' then kind:='published';
    elsif new.status='archived' and old.status is distinct from 'archived' then kind:='archived';
    -- Research completion is captured after results and sources commit, via the job trigger.
    elsif new.status in ('identifying','researching','preparing_listing') or
      (new.status='ready_for_review' and old.status in ('identifying','researching','preparing_listing','queued')) then return null;
    elsif (after_snapshot - array['status','research_summary','recommended_tests']) =
      (before_snapshot - array['status','research_summary','recommended_tests']) then return null;
    elsif old.status='published' then kind:='listing_changed';
    elsif new.status in ('ready_for_review','attention','draft') then kind:='review_saved';
    else kind:='inputs_updated'; end if;
  end if;
  insert into public.item_pricing_records(workspace_id,item_id,event_type,source_key,item_version,actor_user_id,snapshot)
  values(new.workspace_id,new.id,kind,'item:'||new.version::text||':'||kind,new.version,auth.uid(),after_snapshot)
  on conflict(workspace_id,item_id,source_key) do nothing;
  return null;
end;
$function$
;
CREATE OR REPLACE FUNCTION merchant_private.capture_completed_research_record()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare i public.inventory_items;
begin
  if new.status<>'succeeded' then return null; end if;
  if tg_op='UPDATE' and old.status='succeeded' and old.completed_at is not distinct from new.completed_at then return null; end if;
  select * into i from public.inventory_items where workspace_id=new.workspace_id and id=new.item_id;
  if not found then return null; end if;
  insert into public.item_pricing_records(workspace_id,item_id,event_type,source_key,item_version,actor_user_id,research_job_id,research_attempt,snapshot,research)
  values(new.workspace_id,new.item_id,'research_completed','research:'||new.id::text||':'||new.attempt_count::text||':'||coalesce(new.completed_at::text,''),
    i.version,new.requested_by,new.id,new.attempt_count,merchant_private.pricing_snapshot(i),merchant_private.pricing_research_evidence(new.workspace_id,new.item_id))
  on conflict(workspace_id,item_id,source_key) do nothing;
  return null;
end;
$function$
;
CREATE OR REPLACE FUNCTION merchant_private.prevent_pricing_record_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin raise exception 'Pricing records are append-only'; end;
$function$
;
CREATE OR REPLACE FUNCTION public.claim_research_jobs(p_limit integer DEFAULT 1)
 RETURNS SETOF research_jobs
 LANGUAGE sql
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
  with candidates as (
    select id
    from public.research_jobs
    where status = 'queued'
       or (status = 'running' and (lease_expires_at is null or lease_expires_at < now()))
    order by queued_at, id
    limit greatest(1, least(p_limit, 5))
    for update skip locked
  )
  update public.research_jobs j
  set status = 'running',
      attempt_count = j.attempt_count + 1,
      started_at = now(),
      lease_expires_at = now() + interval '10 minutes'
  from candidates c
  where j.id = c.id
  returning j.*;
$function$
;
CREATE OR REPLACE FUNCTION public.commit_ai_research(p_workspace_id uuid, p_item_id uuid, p_job_id uuid, p_actor_id uuid, p_item jsonb, p_results jsonb, p_sources jsonb, p_suggested_price_minor bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
declare
  r jsonb;
  s jsonb;
begin
  update public.inventory_items set
    status = 'ready_for_review',
    title = p_item->>'title',
    listing_title = p_item->>'listing_title',
    description = p_item->>'description',
    brand = p_item->>'brand',
    model = p_item->>'model',
    category = p_item->>'category',
    condition = p_item->>'condition',
    vendor = p_item->>'vendor',
    product_type = p_item->>'product_type',
    tags = coalesce(array(select jsonb_array_elements_text(p_item->'tags')), '{}'),
    research_summary = p_item->>'research_summary',
    recommended_tests = coalesce(p_item->'recommended_tests', '[]'::jsonb),
    suggested_price_minor = p_suggested_price_minor,
    original_retail_price_minor = nullif(p_item->>'original_retail_price_minor', '')::bigint
  where workspace_id = p_workspace_id and id = p_item_id;
  if not found then raise exception 'Research item was not found'; end if;

  delete from public.research_results
  where workspace_id = p_workspace_id and item_id = p_item_id and provider = 'openai';

  for r in select value from jsonb_array_elements(p_results) loop
    insert into public.research_results (
      id, workspace_id, item_id, field_name, suggested_value,
      confidence, rationale, provider, model
    ) values (
      (r->>'id')::uuid, p_workspace_id, p_item_id, r->>'field_name',
      r->'suggested_value', (r->>'confidence')::numeric, r->>'rationale',
      'openai', r->>'model'
    );
  end loop;

  for s in select value from jsonb_array_elements(p_sources) loop
    insert into public.research_sources (
      workspace_id, research_result_id, source_url, source_title, source_type,
      observed_price_minor, currency_code, condition, observed_at, notes
    ) values (
      p_workspace_id, (s->>'research_result_id')::uuid, s->>'source_url',
      s->>'source_title', 'web_search', nullif(s->>'observed_price_minor', '')::bigint,
      'USD', s->>'condition', nullif(s->>'observed_at', '')::timestamptz, s->>'notes'
    );
  end loop;

  update public.research_jobs
  set status = 'succeeded', completed_at = now(), lease_expires_at = null,
      last_error_code = null, last_error_message = null
  where id = p_job_id and workspace_id = p_workspace_id and item_id = p_item_id;
  if not found then raise exception 'Research job was not found'; end if;

  insert into public.audit_events (
    workspace_id, item_id, actor_user_id, event_type, after_json
  ) values (
    p_workspace_id, p_item_id, p_actor_id, 'ai_research_completed',
    jsonb_build_object('suggested_price_minor', p_suggested_price_minor,
      'source_count', jsonb_array_length(p_sources))
  );
end;
$function$
;
CREATE OR REPLACE FUNCTION public.right2inv_reorder_photos(p_workspace_id uuid, p_item_id uuid, p_version bigint, p_photo_ids uuid[], p_request_id uuid DEFAULT NULL::uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item public.inventory_items; result_version bigint; count_photos integer;
begin
 if auth.uid() is null or not exists(select 1 from public.workspace_members where user_id=auth.uid() and workspace_id=p_workspace_id) then raise exception 'Workspace access required' using errcode='42501'; end if;
 select * into item from public.inventory_items where workspace_id=p_workspace_id and id=p_item_id for update;
 if p_request_id is not null and item.inspection_results->'photo_order'->>'requestId'=p_request_id::text
 and item.inspection_results->'photo_order'->'ids'=to_jsonb(p_photo_ids)
 and item.version=(item.inspection_results->'photo_order'->>'version')::bigint then return item.version;end if;
 if item.id is null or item.version is distinct from p_version or item.status not in ('queued','attention','ready_for_review') then raise exception 'Item changed before photo ordering' using errcode='40001'; end if;
 select count(*) into count_photos from public.inventory_photos where workspace_id=p_workspace_id and item_id=p_item_id and upload_status='uploaded' and removed_at is null;
 if p_photo_ids is null or cardinality(p_photo_ids)<>count_photos or count_photos not between 1 and 10
    or (select count(distinct id) from unnest(p_photo_ids) id)<>count_photos
    or exists(select 1 from unnest(p_photo_ids) id where not exists(select 1 from public.inventory_photos p where p.id=id and p.workspace_id=p_workspace_id and p.item_id=p_item_id and p.upload_status='uploaded' and p.removed_at is null))
 then raise exception 'Photo selection changed' using errcode='40001'; end if;
 update public.inventory_photos p set sort_order=ordered.position-1
 from unnest(p_photo_ids) with ordinality ordered(id,position)
 where p.id=ordered.id and p.item_id=p_item_id and p.workspace_id=p_workspace_id;
 update public.inventory_items set inspection_results=jsonb_set(coalesce(inspection_results,'{}'::jsonb),'{photo_order}',jsonb_build_object('requestId',p_request_id,'ids',p_photo_ids,'version',item.version+1)) where id=p_item_id and workspace_id=p_workspace_id returning version into result_version;
 return result_version;
end; $function$
;

revoke all on all functions in schema merchant_private from public,anon,authenticated;
revoke all on function public.bump_inventory_item_version(),public.claim_research_jobs(integer),
 public.commit_ai_research(uuid,uuid,uuid,uuid,jsonb,jsonb,jsonb,bigint),
 public.right2inv_reorder_photos(uuid,uuid,bigint,uuid[],uuid) from public,anon,authenticated;
grant execute on function public.claim_research_jobs(integer),
 public.commit_ai_research(uuid,uuid,uuid,uuid,jsonb,jsonb,jsonb,bigint) to service_role;
grant execute on function public.right2inv_reorder_photos(uuid,uuid,bigint,uuid[],uuid) to authenticated,service_role;

create trigger inventory_item_version before insert or update on public.inventory_items
for each row execute function public.bump_inventory_item_version();
create trigger inventory_pricing_record after insert or update on public.inventory_items
for each row execute function merchant_private.capture_inventory_pricing_record();
create trigger research_completed_record after insert or update on public.research_jobs
for each row execute function merchant_private.capture_completed_research_record();
create trigger immutable_pricing_records before update or delete on public.item_pricing_records
for each row execute function merchant_private.prevent_pricing_record_update();

-- Restore the mapped user's exact saved forms and current evidence, without jobs.
insert into public.mayfaire_preferences(user_id,workspace_id,preferences)
select (mapping.identity_map->>(r.payload->>'user_id'))::uuid,mapping.target_workspace_id,r.payload->'preferences'
from merchant_private.source_records r join merchant_private.import_runs mapping on mapping.id=r.import_id
where mapping.status='imported' and r.relation='public.mayfaire_preferences'
  and mapping.identity_map ? (r.payload->>'user_id');
insert into public.research_results
select (jsonb_populate_record(null::public.research_results,r.payload||jsonb_build_object(
  'source_reviewed_by',r.payload->'reviewed_by','reviewed_by',mapping.identity_map->>(r.payload->>'reviewed_by')))).*
from merchant_private.source_records r join merchant_private.import_runs mapping on mapping.id=r.import_id
where mapping.status='imported' and r.relation='public.research_results';
insert into public.research_sources
select (jsonb_populate_record(null::public.research_sources,r.payload)).*
from merchant_private.source_records r join merchant_private.import_runs mapping on mapping.id=r.import_id
where mapping.status='imported' and r.relation='public.research_sources';

