-- TST Hub, migration 0003: private bucket for optional match screenshots (max 500 KB, images only).
-- Needs Supabase Storage (not available in a plain Postgres), so it is not part of the automated DB test.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('friendly-shots', 'friendly-shots', false, 512000, array['image/jpeg','image/webp','image/png'])
on conflict (id) do update set file_size_limit = 512000, allowed_mime_types = array['image/jpeg','image/webp','image/png'], public = false;

-- Files live under <user id>/<file>. Members read all; you write and delete only in your own folder; admins delete any.
drop policy if exists shots_read on storage.objects;
create policy shots_read on storage.objects for select to authenticated
  using (bucket_id = 'friendly-shots' and public.is_member());
drop policy if exists shots_write on storage.objects;
create policy shots_write on storage.objects for insert to authenticated
  with check (bucket_id = 'friendly-shots' and public.is_member() and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists shots_delete on storage.objects;
create policy shots_delete on storage.objects for delete to authenticated
  using (bucket_id = 'friendly-shots' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
