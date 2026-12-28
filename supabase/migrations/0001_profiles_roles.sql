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
