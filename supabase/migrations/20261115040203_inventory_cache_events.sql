-- Notifications contain only identity/version, never inventory facts or credentials.
create function account_private.inventory_events_allowed(topic text)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare parts text[]:=pg_catalog.string_to_array(topic,':');w uuid;s uuid;u uuid:=auth.uid();
begin
 if u is null or pg_catalog.array_length(parts,1)<>3 or parts[1]<>'inventory' then return false;end if;
 begin w:=parts[2]::uuid;s:=parts[3]::uuid;if s is distinct from (auth.jwt()->>'session_id')::uuid then return false;end if;exception when others then return false;end;
 return exists(select 1 from public.workspace_members m join auth.sessions a on a.user_id=m.user_id join auth.users b on b.id=m.user_id
 where m.workspace_id=w and m.user_id=u and a.id=s and (a.not_after is null or a.not_after>now()) and b.email_confirmed_at is not null and not b.is_anonymous);
end;$$;
revoke all on function account_private.inventory_events_allowed(text) from public,anon;
grant execute on function account_private.inventory_events_allowed(text) to authenticated;
create policy merchant_inventory_notifications on realtime.messages for select to authenticated
using(extension='broadcast' and account_private.inventory_events_allowed(realtime.topic()));

create function account_private.notify_inventory_change()
returns trigger language plpgsql security definer set search_path='' as $$
declare record_id uuid;w uuid;v bigint;target record;
begin
 record_id:=coalesce(new.id,old.id);w:=coalesce(new.workspace_id,old.workspace_id);v:=coalesce(new.version,old.version);
 -- Current membership AND session fanout prevents revoked subscribers receiving later events.
 for target in select s.id from public.workspace_members m join auth.sessions s on s.user_id=m.user_id join auth.users u on u.id=m.user_id
 where m.workspace_id=w and (s.not_after is null or s.not_after>now()) and u.email_confirmed_at is not null and not u.is_anonymous
 loop
 perform realtime.send(pg_catalog.jsonb_build_object('id',record_id,'version',v,'operation',tg_op),'change','inventory:'||w::text||':'||target.id::text,true);
 end loop;return null;
end;$$;
revoke all on function account_private.notify_inventory_change() from public,anon,authenticated;
create trigger merchant_inventory_change after insert or update or delete on public.inventory_items for each row execute function account_private.notify_inventory_change();
