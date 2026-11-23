-- Prevent direct REST clients from changing an investigation's workspace or author.
revoke update on table public.studio_investigations from authenticated;
grant update (title,item_type,is_template,sort_order,episode,updated_at) on public.studio_investigations to authenticated;
