-- Existing per-user/workspace Shows settings. No events, reservations, sales or jobs.
alter table public.mayfaire_preferences add column shows_version bigint not null default 1 check(shows_version>=0);
alter table public.mayfaire_preferences add column shows_request_id uuid;
create function public.merchant_save_shows(p_workspace_id uuid,p_expected_version bigint,p_shows jsonb,p_request_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare pref public.mayfaire_preferences;
begin
 if auth.uid() is null or not exists(select 1 from public.workspace_members where workspace_id=p_workspace_id and user_id=auth.uid()) then raise exception 'Workspace access required' using errcode='42501'; end if;
 if p_request_id is null then raise exception 'A save request ID is required'; end if;
 if p_expected_version is null or p_expected_version<0 or p_shows is null or jsonb_typeof(p_shows)<>'object' or octet_length(p_shows::text)>120000 then raise exception 'Invalid show settings'; end if;
 insert into public.mayfaire_preferences(user_id,workspace_id,preferences,shows_version) values(auth.uid(),p_workspace_id,'{}',0) on conflict do nothing;
 select * into strict pref from public.mayfaire_preferences where user_id=auth.uid() and workspace_id=p_workspace_id for update;
 if pref.shows_request_id=p_request_id and pref.preferences->'shows'=p_shows then return jsonb_build_object('shows',p_shows,'version',pref.shows_version); end if;
 if pref.shows_version<>p_expected_version then raise exception 'Shows changed in another session. Reload before saving; your draft is kept.' using errcode='40001'; end if;
 update public.mayfaire_preferences set preferences=jsonb_set(preferences,'{shows}',p_shows),shows_version=shows_version+1,shows_request_id=p_request_id
 where user_id=auth.uid() and workspace_id=p_workspace_id returning * into pref;
 return jsonb_build_object('shows',pref.preferences->'shows','version',pref.shows_version);
end; $$;
-- Other preference editors must not overwrite show plans from an old full snapshot.
create function public.merchant_save_preferences(p_workspace_id uuid,p_preferences jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.workspace_members where workspace_id=p_workspace_id and user_id=auth.uid()) then raise exception 'Workspace access required' using errcode='42501'; end if;
 if p_preferences is null or jsonb_typeof(p_preferences)<>'object' or octet_length(p_preferences::text)>120000 then raise exception 'Invalid preferences'; end if;
 insert into public.mayfaire_preferences(user_id,workspace_id,preferences)
 values(auth.uid(),p_workspace_id,p_preferences-'shows')
 on conflict(user_id,workspace_id) do update set preferences=public.mayfaire_preferences.preferences||(excluded.preferences-'shows')
 returning preferences into result;
 return result;
end; $$;
revoke all on function public.merchant_save_shows(uuid,bigint,jsonb,uuid),public.merchant_save_preferences(uuid,jsonb) from public,anon;
grant execute on function public.merchant_save_shows(uuid,bigint,jsonb,uuid),public.merchant_save_preferences(uuid,jsonb) to authenticated;
