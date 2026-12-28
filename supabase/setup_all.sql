-- TST Hub: ALL database setup in one paste (0001-0005). Run once in Supabase SQL Editor.

-- ===== supabase/migrations/0001_profiles_roles.sql =====
-- TST Hub, migration 0001: profiles, roles, player linking, delete-account.
-- New accounts are members as soon as the emailed code is confirmed (no admin approval).
-- An admin can still suspend someone by setting their role to 'pending'.
-- Run once in the Supabase SQL editor (or `supabase db push`).

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  display_name text,
  role        text not null default 'member' check (role in ('pending','member','admin')),
  player_slug text unique,               -- one roster player <-> one account
  is_other    boolean not null default false, -- signed up as "someone else" (not a roster player)
  created_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- helper: is the caller an admin? (security definer so it can read profiles without recursion)
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- helper: is the caller an approved member or admin?
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('member','admin'));
$$;

-- READ: you see your own row; admins see everyone.
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- WRITE: users may change only display_name of their own row. Role and player_slug
-- can only change through the functions below. No insert/delete policy = denied.
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

-- Create a profile automatically when someone signs up. The chosen roster player
-- travels in the signup metadata; if somebody already holds it, the profile is
-- created without a player and the app asks the user to choose again.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare slug text := nullif(new.raw_user_meta_data->>'player_slug','');
begin
  begin
    insert into public.profiles (id, email, display_name, player_slug, is_other)
    values (new.id, new.email, nullif(new.raw_user_meta_data->>'display_name',''), slug, coalesce((new.raw_user_meta_data->>'other') = 'true', false));
  exception when unique_violation then
    insert into public.profiles (id, email, display_name)
    values (new.id, new.email, nullif(new.raw_user_meta_data->>'display_name',''));
  end;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Claim a roster player for the logged-in account (only if still free).
create or replace function public.claim_player(p_slug text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists (select 1 from public.profiles where id = auth.uid() and player_slug is not null) then
    raise exception 'you already have a player';
  end if;
  begin
    update public.profiles set player_slug = p_slug where id = auth.uid();
  exception when unique_violation then
    raise exception 'that player is already linked to another account';
  end;
end $$;

-- Admin: change someone's role. An admin cannot demote the last admin.
create or replace function public.set_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if p_role not in ('pending','member','admin') then raise exception 'bad role'; end if;
  if p_role <> 'admin'
     and (select role from public.profiles where id = p_user) = 'admin'
     and (select count(*) from public.profiles where role = 'admin') <= 1 then
    raise exception 'cannot remove the last admin';
  end if;
  update public.profiles set role = p_role where id = p_user;
end $$;

-- Admin: free a player so another account can claim it.
create or replace function public.release_player(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  update public.profiles set player_slug = null where id = p_user;
end $$;

-- Delete my own account and everything tied to it (profile cascades from auth.users).
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- Only signed-in users may call these.
revoke all on function public.claim_player(text), public.set_role(uuid,text),
  public.release_player(uuid), public.delete_my_account(), public.is_admin(), public.is_member() from public, anon;
grant execute on function public.claim_player(text), public.set_role(uuid,text),
  public.release_player(uuid), public.delete_my_account(), public.is_admin(), public.is_member() to authenticated;

-- Which roster players are already linked? Returns slugs only (no personal data), so the
-- signup screen can grey them out.
create or replace function public.taken_players() returns setof text
language sql stable security definer set search_path = public as $$
  select player_slug from public.profiles where player_slug is not null;
$$;
revoke all on function public.taken_players() from public;
grant execute on function public.taken_players() to anon, authenticated;

-- ===== supabase/migrations/0002_friendly_stats.sql =====
-- TST Hub, migration 0002: friendly match stats (kept completely separate from the COBEG community numbers).

create table if not exists public.friendly_matches (
  id             uuid primary key default gen_random_uuid(),
  player_slug    text not null,                     -- whose stats these are
  submitted_by   uuid not null references public.profiles(id) on delete cascade,
  match_date     date not null default current_date,
  opponent       text not null check (char_length(opponent) between 1 and 60),
  opponent_slug  text,                              -- set when the opponent is also a TST player ("Internal")
  result         text not null check (result in ('W','D','L')),
  goals_for      smallint not null check (goals_for between 0 and 50),
  goals_against  smallint not null check (goals_against between 0 and 50),
  player_goals   smallint not null default 0 check (player_goals between 0 and 50),
  player_assists smallint not null default 0 check (player_assists between 0 and 50),
  internal       boolean not null default false,
  mirror_of      uuid references public.friendly_matches(id) on delete cascade,
  screenshot_path text,
  created_at     timestamptz not null default now(),
  check ((result = 'W' and goals_for > goals_against) or (result = 'D' and goals_for = goals_against) or (result = 'L' and goals_for < goals_against)),
  check (internal = (opponent_slug is not null)),
  check (opponent_slug is distinct from player_slug)
);
create index if not exists friendly_matches_player_idx on public.friendly_matches (player_slug, match_date desc);
create index if not exists friendly_matches_recent_idx on public.friendly_matches (created_at desc);

alter table public.friendly_matches enable row level security;
revoke all on public.friendly_matches from anon, authenticated;
grant select, insert, delete on public.friendly_matches to authenticated;

-- Approved members can read everything (the squad table is shared).
drop policy if exists fm_select on public.friendly_matches;
create policy fm_select on public.friendly_matches for select to authenticated using (public.is_member());

-- A member can add stats for their own linked player; an admin for anyone. Mirrors are made by the trigger only.
drop policy if exists fm_insert on public.friendly_matches;
create policy fm_insert on public.friendly_matches for insert to authenticated
  with check (
    public.is_member() and submitted_by = auth.uid() and mirror_of is null
    and (public.is_admin() or player_slug = (select player_slug from public.profiles where id = auth.uid()))
  );

-- Undo / remove: your own entries, or any entry for admins.
drop policy if exists fm_delete on public.friendly_matches;
create policy fm_delete on public.friendly_matches for delete to authenticated
  using (public.is_member() and mirror_of is null and (submitted_by = auth.uid() or public.is_admin()));

-- Internal match (opponent is a TST player): create the mirrored row for the opponent, result swapped.
create or replace function public.make_mirror() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.internal and new.mirror_of is null then
    insert into public.friendly_matches
      (player_slug, submitted_by, match_date, opponent, opponent_slug, result, goals_for, goals_against, internal, mirror_of)
    values
      (new.opponent_slug, new.submitted_by, new.match_date, new.player_slug, new.player_slug,
       case new.result when 'W' then 'L' when 'L' then 'W' else 'D' end,
       new.goals_against, new.goals_for, true, new.id);
  end if;
  return new;
end $$;
drop trigger if exists friendly_mirror on public.friendly_matches;
create trigger friendly_mirror after insert on public.friendly_matches for each row execute function public.make_mirror();

-- Totals per player. Win rate = (W + D/2) / P x 100.
create or replace view public.friendly_player_totals with (security_invoker = true) as
select player_slug,
       count(*)::int                                   as played,
       count(*) filter (where result='W')::int         as wins,
       count(*) filter (where result='D')::int         as draws,
       count(*) filter (where result='L')::int         as losses,
       sum(goals_for)::int                              as goals_for,
       sum(goals_against)::int                          as goals_against,
       sum(player_goals)::int                           as goals,
       sum(player_assists)::int                         as assists,
       round(((count(*) filter (where result='W')) + (count(*) filter (where result='D')) / 2.0) * 100.0 / count(*), 1) as win_rate
from public.friendly_matches
group by player_slug;

-- Friendly Overall for the whole club. Mirrored rows are skipped so an internal match counts once.
create or replace view public.friendly_overall with (security_invoker = true) as
select count(*)::int                                   as played,
       count(*) filter (where result='W')::int         as wins,
       count(*) filter (where result='D')::int         as draws,
       count(*) filter (where result='L')::int         as losses,
       coalesce(sum(goals_for),0)::int                  as goals_for,
       coalesce(sum(goals_against),0)::int              as goals_against,
       case when count(*) = 0 then 0 else round(((count(*) filter (where result='W')) + (count(*) filter (where result='D')) / 2.0) * 100.0 / count(*), 1) end as win_rate
from public.friendly_matches where mirror_of is null;

grant select on public.friendly_player_totals, public.friendly_overall to authenticated;

-- Admin: list all accounts with their roles (profiles RLS already allows admins to read all rows).

-- ===== supabase/migrations/0003_friendly_storage.sql =====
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

-- ===== supabase/migrations/0004_memories.sql =====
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

-- ===== supabase/migrations/0005_memories_storage.sql =====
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
