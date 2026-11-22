-- Restore references, not the Shopify catalog. Original products remain in Shopify.
create table public.shopify_product_mappings (
 workspace_id uuid not null, item_id uuid not null,
 shopify_product_gid text, shopify_variant_gid text, sync_status text not null default 'pending',
 last_synced_at timestamptz, last_error_code text, last_error_message text,
 shopify_location_gid text, shopify_inventory_item_gid text,
 stock_initialization jsonb, stock_initialized_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 primary key(workspace_id,item_id),
 foreign key(workspace_id,item_id) references public.inventory_items(workspace_id,id) on delete restrict
);
create index shopify_mapping_variant on public.shopify_product_mappings(workspace_id,shopify_variant_gid);
create table public.shopify_publish_jobs (
 workspace_id uuid not null, item_id uuid not null,
 status text not null check(status in('running','failed','succeeded')),
 expected_version bigint not null, actor_user_id uuid references auth.users(id) on delete restrict,
 lease_expires_at timestamptz, last_error text, updated_at timestamptz not null default now(),
 primary key(workspace_id,item_id),
 foreign key(workspace_id,item_id) references public.inventory_items(workspace_id,id) on delete restrict
);
create index shopify_publish_actor on public.shopify_publish_jobs(actor_user_id);
alter table public.shopify_product_mappings enable row level security;
alter table public.shopify_publish_jobs enable row level security;
revoke all on public.shopify_product_mappings,public.shopify_publish_jobs from public,anon,authenticated;
grant select on public.shopify_product_mappings,public.shopify_publish_jobs to authenticated;
grant all on public.shopify_product_mappings,public.shopify_publish_jobs to service_role;
create policy member_shopify_mapping on public.shopify_product_mappings for select to authenticated
using(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())));
create policy member_shopify_job on public.shopify_publish_jobs for select to authenticated
using(workspace_id in(select workspace_id from public.workspace_members where user_id=(select auth.uid())));
-- Store-only edits also need an audit trail; no fabricated local inventory item.
alter table public.audit_events alter column item_id drop not null;
insert into public.shopify_product_mappings
select (jsonb_populate_record(null::public.shopify_product_mappings,r.payload)).*
from merchant_private.source_records r join merchant_private.import_runs m on m.id=r.import_id
where m.status='imported' and r.relation='public.shopify_product_mappings';

-- Service-only, invoker functions. No credits, rewards or historical publication replay.
create function public.claim_shopify_publish(p_workspace_id uuid,p_item_id uuid,p_expected_version bigint,p_actor_id uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare claimed uuid;
begin
 perform 1 from public.inventory_items where workspace_id=p_workspace_id and id=p_item_id
   and version=p_expected_version and status in('ready_for_review','draft') for update;
 if not found then raise exception 'Item changed before publication'; end if;
 if not exists(select 1 from public.workspace_members where workspace_id=p_workspace_id and user_id=p_actor_id) then raise exception 'Workspace access required'; end if;
 insert into public.shopify_publish_jobs(workspace_id,item_id,status,expected_version,actor_user_id,lease_expires_at)
 values(p_workspace_id,p_item_id,'running',p_expected_version,p_actor_id,now()+interval '10 minutes')
 on conflict(workspace_id,item_id) do update set status='running',expected_version=excluded.expected_version,
 actor_user_id=excluded.actor_user_id,lease_expires_at=excluded.lease_expires_at,last_error=null,updated_at=now()
 where public.shopify_publish_jobs.status in('failed','succeeded') or public.shopify_publish_jobs.lease_expires_at<now()
 returning item_id into claimed;
 return claimed is not null;
end; $$;
create function public.merchant_complete_publication(p_workspace_id uuid,p_item_id uuid,p_listing jsonb,p_audit jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare job public.shopify_publish_jobs;
begin
 select * into strict job from public.shopify_publish_jobs where workspace_id=p_workspace_id and item_id=p_item_id for update;
 if job.status='succeeded' then return; end if;
 if job.status<>'running' or not exists(select 1 from public.workspace_members where workspace_id=p_workspace_id and user_id=job.actor_user_id) then raise exception 'Publication access changed'; end if;
 update public.inventory_items set status='published',approved_price_minor=(p_listing->>'approved_price_minor')::bigint,
 listing_title=p_listing->>'listing_title',description=p_listing->>'description',brand=p_listing->>'brand',
 vendor=p_listing->>'vendor',product_type=p_listing->>'product_type',tags=array(select jsonb_array_elements_text(p_listing->'tags')),
 inspection_results=jsonb_set(inspection_results,'{sales_plan}',p_listing->'sales_plan')
 where workspace_id=p_workspace_id and id=p_item_id and version=job.expected_version and status in('ready_for_review','draft');
 if not found then raise exception 'Item changed during publication; Shopify may have saved. Refresh before retrying'; end if;
 insert into public.audit_events(workspace_id,item_id,actor_user_id,event_type,after_json)
 values(p_workspace_id,p_item_id,job.actor_user_id,'shopify_product_published',p_audit);
 update public.shopify_publish_jobs set status='succeeded',updated_at=now(),lease_expires_at=now() where workspace_id=p_workspace_id and item_id=p_item_id;
end; $$;
revoke all on function public.claim_shopify_publish(uuid,uuid,bigint,uuid),public.merchant_complete_publication(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.claim_shopify_publish(uuid,uuid,bigint,uuid),public.merchant_complete_publication(uuid,uuid,jsonb,jsonb) to service_role;
