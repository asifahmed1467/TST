-- TST Hub, migration 0004: member-uploaded Memories photos (table). Files live in the private 'memories' bucket (0005).
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  uploaded_by uuid not null references public.profiles(id) on delete cascade,
  path text not null,
  caption text check (caption is null or char_length(caption) <= 140),
  width int check (width is null or width between 1 and 10000),
  height int check (height is null or height between 1 and 10000),
  created_at timestamptz not null default now()
);
alter table public.memories enable row level security;
revoke all on public.memories from anon, authenticated;
grant select, insert, delete on public.memories to authenticated;

drop policy if exists mem_select on public.memories;
create policy mem_select on public.memories for select to authenticated using (public.is_member());
drop policy if exists mem_insert on public.memories;
create policy mem_insert on public.memories for insert to authenticated
  with check (public.is_member() and uploaded_by = auth.uid());
drop policy if exists mem_delete on public.memories;
create policy mem_delete on public.memories for delete to authenticated
  using (public.is_member() and (uploaded_by = auth.uid() or public.is_admin()));
