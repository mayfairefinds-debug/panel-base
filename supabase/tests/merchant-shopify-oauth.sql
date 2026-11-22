-- Run after the transactional prepaid fixture, using only its synthetic OAuth store.
set local role service_role;
select public.merchant_connection_refresh_claim('a9600000-0000-0000-0000-000000000001','b9600000-0000-0000-0000-000000000001','d9600000-0000-0000-0000-000000000001',1,'f9600000-0000-0000-0000-000000000001');
do $$declare v bigint;begin
 begin
  perform public.merchant_connection_refresh_claim('a9600000-0000-0000-0000-000000000001','b9600000-0000-0000-0000-000000000001','d9600000-0000-0000-0000-000000000001',1,'f9600000-0000-0000-0000-000000000002');
  raise exception 'Concurrent refresh lease acquired';exception when serialization_failure then null;end;
 begin
  perform public.merchant_connection_refresh_finish('a9600000-0000-0000-0000-000000000001','b9600000-0000-0000-0000-000000000001','d9600000-0000-0000-0000-000000000001',1,'f9600000-0000-0000-0000-000000000002','{}',false);
  raise exception 'Wrong lease rotated credentials';exception when serialization_failure then null;end;
 v:=public.merchant_connection_refresh_finish('a9600000-0000-0000-0000-000000000001','b9600000-0000-0000-0000-000000000001','d9600000-0000-0000-0000-000000000001',1,'f9600000-0000-0000-0000-000000000001','{"version":"1","iv":"rotated-fixture","ciphertext":"fixture"}',false);
 if v<>2 then raise exception 'Credential revision not advanced';end if;
 begin
  perform public.merchant_shopify_uninstalled('token-fixture.myshopify.com','gid://shopify/Shop/960',1,1);
  raise exception 'Stale uninstall removed a rotated credential';exception when serialization_failure then null;end;
 perform public.merchant_shopify_uninstalled('token-fixture.myshopify.com','gid://shopify/Shop/960',1,2);
 if exists(select 1 from connector_private.credentials v join public.store_connections c on c.id=v.connection_id where c.domain='token-fixture.myshopify.com') then raise exception 'Confirmed uninstall retained credential';end if;
 if not exists(select 1 from public.inventory_items where id='c9600000-0000-0000-0000-000000000001') then raise exception 'Uninstall removed inventory';end if;
end; $$;
reset role;
