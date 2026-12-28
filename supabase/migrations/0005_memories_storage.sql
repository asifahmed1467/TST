-- TST Hub, migration 0005: private bucket for Memories photos (max 1 MB, images only).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('memories', 'memories', false, 1048576, array['image/jpeg','image/webp','image/png'])
on conflict (id) do update set file_size_limit = 1048576, allowed_mime_types = array['image/jpeg','image/webp','image/png'], public = false;

drop policy if exists mem_files_read on storage.objects;
create policy mem_files_read on storage.objects for select to authenticated
  using (bucket_id = 'memories' and public.is_member());
drop policy if exists mem_files_write on storage.objects;
create policy mem_files_write on storage.objects for insert to authenticated
  with check (bucket_id = 'memories' and public.is_member() and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists mem_files_delete on storage.objects;
create policy mem_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'memories' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
