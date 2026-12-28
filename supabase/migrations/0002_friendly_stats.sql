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
