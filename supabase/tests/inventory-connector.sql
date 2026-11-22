-- Destination only. Synthetic DB confirmation, no Shopify requests; all rolled back.
begin;
insert into auth.users(id) values('a4000000-0000-0000-0000-000000000001'),('a4000000-0000-0000-0000-000000000002');
insert into public.workspaces(id,name) values('b4000000-0000-0000-0000-000000000001','Connector fixture');
insert into public.workspace_members(workspace_id,user_id,role) values('b4000000-0000-0000-0000-000000000001','a4000000-0000-0000-0000-000000000001','owner');
insert into public.inventory_items(id,workspace_id,title,status,quantity,currency_code,intake_cost_minor)
values('c4000000-0000-0000-0000-000000000001','b4000000-0000-0000-0000-000000000001','Connector fixture','ready_for_review',1,'USD',100);
insert into public.shopify_product_mappings(workspace_id,item_id,shopify_variant_gid)
values('b4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000001','gid://shopify/ProductVariant/1');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a4000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
do $$ begin
 if (select count(*) from public.shopify_product_mappings where item_id='c4000000-0000-0000-0000-000000000001')<>1 then raise exception 'Member mapping missing'; end if;
 if has_table_privilege(current_user,'public.shopify_product_mappings','INSERT') or has_table_privilege(current_user,'public.shopify_publish_jobs','UPDATE') then raise exception 'Client publication grant exposed'; end if;
 if has_function_privilege(current_user,'public.claim_shopify_publish(uuid,uuid,bigint,uuid)','EXECUTE') or has_function_privilege(current_user,'public.merchant_complete_publication(uuid,uuid,jsonb,jsonb)','EXECUTE') then raise exception 'Client publication RPC exposed'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"a4000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
do $$ begin
 if exists(select 1 from public.shopify_product_mappings) or exists(select 1 from public.shopify_publish_jobs) then raise exception 'Nonmember store references exposed'; end if;
end $$;
reset role;
set local role service_role;
do $$ begin
 if not public.claim_shopify_publish('b4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000001',1,'a4000000-0000-0000-0000-000000000001') then raise exception 'Claim failed'; end if;
 if public.claim_shopify_publish('b4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000001',1,'a4000000-0000-0000-0000-000000000001') then raise exception 'Concurrent claim accepted'; end if;
 -- Another edit cannot be silently overwritten by a late external confirmation.
 update public.inventory_items set location_bin='Changed during publication' where id='c4000000-0000-0000-0000-000000000001';
 begin
 perform public.merchant_complete_publication('b4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000001','{"tags":[],"sales_plan":"{}","approved_price_minor":500}','{}');
 raise exception 'Stale confirmation accepted';
 exception when raise_exception then if sqlerrm='Stale confirmation accepted' then raise; end if; end;
 update public.shopify_publish_jobs set status='failed' where item_id='c4000000-0000-0000-0000-000000000001';
 if not public.claim_shopify_publish('b4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000001',2,'a4000000-0000-0000-0000-000000000001') then raise exception 'Retry claim failed'; end if;
 perform public.merchant_complete_publication('b4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000001','{"tags":[],"sales_plan":"{}","approved_price_minor":500,"listing_title":"Confirmed fixture"}','{}');
 perform public.merchant_complete_publication('b4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000001','{"tags":[]}','{}');
 if not exists(select 1 from public.inventory_items where id='c4000000-0000-0000-0000-000000000001' and status='published' and intake_cost_minor=100 and quantity=1 and location_bin='Changed during publication') then raise exception 'Publication lost private facts'; end if;
 if (select count(*) from public.audit_events where item_id='c4000000-0000-0000-0000-000000000001')<>1 then raise exception 'Publication audit duplicated'; end if;
end $$;
-- Attention remains an honest failed-research status until explicit manual publication.
insert into public.inventory_items(id,workspace_id,title,listing_title,description,condition,status,quantity,currency_code,intake_cost_minor,approved_price_minor,inspection_results,research_summary)
values('c4000000-0000-0000-0000-000000000002','b4000000-0000-0000-0000-000000000001','Manual fixture','Manual fixture','Reviewed description','Good','attention',1,'USD',100,2800,'{"selling_price":{"mode":"auto"}}','AI pricing failed');
do $$ begin
 begin
 perform public.claim_shopify_publish('b4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000002',1,'a4000000-0000-0000-0000-000000000001');
 raise exception 'Automatic failed-research approval accepted';
 exception when raise_exception then if sqlerrm='Automatic failed-research approval accepted' then raise; end if; end;
 update public.inventory_items set inspection_results='{"selling_price":{"mode":"manual"}}' where id='c4000000-0000-0000-0000-000000000002';
 begin
 perform public.claim_shopify_publish('b4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000002',1,'a4000000-0000-0000-0000-000000000001');
 raise exception 'Stale manual approval accepted';
 exception when raise_exception then if sqlerrm='Stale manual approval accepted' then raise; end if; end;
 if not public.claim_shopify_publish('b4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000002',2,'a4000000-0000-0000-0000-000000000001') then raise exception 'Manual claim failed'; end if;
 if public.claim_shopify_publish('b4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000002',2,'a4000000-0000-0000-0000-000000000001') then raise exception 'Duplicate manual claim accepted'; end if;
 perform public.merchant_complete_publication('b4000000-0000-0000-0000-000000000001','c4000000-0000-0000-0000-000000000002','{"tags":[],"sales_plan":"{}","approved_price_minor":2800,"listing_title":"Manual fixture"}','{"manual_approval":true}');
 if not exists(select 1 from public.inventory_items where id='c4000000-0000-0000-0000-000000000002' and status='published' and research_summary='AI pricing failed') then raise exception 'Manual publication lost research history'; end if;
 if not exists(select 1 from public.audit_events where item_id='c4000000-0000-0000-0000-000000000002' and after_json->>'manual_approval'='true') then raise exception 'Manual approval audit missing'; end if;
end $$;
reset role;
rollback;
