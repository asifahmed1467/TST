import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

// Runs the real migration against an in-memory Postgres with a stub of Supabase's auth schema.
let db: PGlite;
const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const C = '00000000-0000-0000-0000-00000000000c';

async function as(uid: string | null, sql: string, params: unknown[] = []) {
  await db.exec(`select set_config('request.jwt.claim.sub', '${uid ?? ''}', false)`);
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}`);
  try { return await db.query(sql, params); } finally { await db.exec('reset role'); }
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    grant usage on schema public to anon, authenticated;
  `);
  await db.exec(readFileSync('supabase/migrations/0001_profiles_roles.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/0002_friendly_stats.sql', 'utf8'));
  await db.exec(`
    insert into auth.users values ('${A}','a@x.com','{"player_slug":"asif"}'), ('${B}','b@x.com','{"player_slug":"asif"}'), ('${C}','c@x.com','{}');
    update public.profiles set role='admin' where id='${A}';
  `);
});

describe('profiles + roles RLS', () => {
  it('signup creates a member profile (no approval step); a duplicate player is not linked twice', async () => {
    const r = await db.query<{ id: string; role: string; player_slug: string | null }>('select id, role, player_slug from public.profiles order by email');
    expect(r.rows.map((x) => x.role)).toEqual(['admin', 'member', 'member']);
    expect(r.rows[0].player_slug).toBe('asif');
    expect(r.rows[1].player_slug).toBeNull();
  });
  it('"someone else" signups have no player but are flagged, not forced to pick one', async () => {
    const G = '00000000-0000-0000-0000-0000000000ee';
    await db.exec(`insert into auth.users values ('${G}','g@x.com','{"other":"true","display_name":"Guest Guy"}')`);
    const r = await db.query<{ player_slug: string | null; is_other: boolean; display_name: string }>('select player_slug, is_other, display_name from public.profiles where id=$1', [G]);
    expect(r.rows[0]).toEqual({ player_slug: null, is_other: true, display_name: 'Guest Guy' });
    await db.exec(`delete from auth.users where id='${G}'`);
  });
  it('a user sees only their own row', async () => {
    expect((await as(B, 'select id from public.profiles')).rows).toHaveLength(1);
  });
  it('an admin sees everyone', async () => {
    expect((await as(A, 'select id from public.profiles')).rows).toHaveLength(3);
  });
  it('anonymous users see nothing and cannot read', async () => {
    await expect(as(null, 'select * from public.profiles')).rejects.toThrow();
  });
  it('a user cannot promote themselves', async () => {
    await expect(as(B, "update public.profiles set role='admin' where id=$1", [B])).rejects.toThrow();
    await expect(as(B, "select public.set_role($1,'admin')", [B])).rejects.toThrow(/admins only/);
  });
  it('a user cannot steal a player link by direct update', async () => {
    await expect(as(B, "update public.profiles set player_slug='x' where id=$1", [B])).rejects.toThrow();
  });
  it('claim_player refuses a taken player and accepts a free one', async () => {
    await expect(as(B, "select public.claim_player('asif')")).rejects.toThrow(/already/);
    await as(B, "select public.claim_player('sabab')");
    expect((await db.query<{ player_slug: string }>('select player_slug from public.profiles where id=$1', [B])).rows[0].player_slug).toBe('sabab');
  });
  it('an admin can change roles; the last admin cannot be demoted', async () => {
    await as(A, "select public.set_role($1,'member')", [B]);
    expect((await db.query<{ role: string }>('select role from public.profiles where id=$1', [B])).rows[0].role).toBe('member');
    await expect(as(A, "select public.set_role($1,'member')", [A])).rejects.toThrow(/last admin/);
  });
  it('taken_players lists slugs only', async () => {
    const r = await as(null, 'select * from public.taken_players()');
    expect(r.rows.length).toBeGreaterThan(0);
  });
  it('delete_my_account removes the user and cascades the profile', async () => {
    await as(C, 'select public.delete_my_account()');
    expect((await db.query('select 1 from public.profiles where id=$1', [C])).rows).toHaveLength(0);
  });
});

describe('friendly stats RLS', () => {
  // B is a member linked to 'sabab'; A is an admin linked to 'asif'; C was deleted above, so make D (pending)
  const D = '00000000-0000-0000-0000-00000000000d';
  const ins = (uid: string, slug: string, extra = '') =>
    `insert into public.friendly_matches (player_slug, submitted_by, opponent, result, goals_for, goals_against ${extra ? ',' + extra.split('|')[0] : ''}) values ('${slug}', '${uid}', 'Rivals', 'W', 3, 1 ${extra ? ',' + extra.split('|')[1] : ''})`;

  beforeAll(async () => {
    await db.exec(`insert into auth.users values ('${D}','d@x.com','{"player_slug":"rafi"}')`);
    await db.exec(`update public.profiles set role='pending' where id='${D}'`); // a suspended account
  });

  it('a member can add stats for their own player', async () => {
    await as(B, ins(B, 'sabab'));
    expect((await db.query('select 1 from public.friendly_matches')).rows).toHaveLength(1);
  });
  it('a member cannot add stats for someone else', async () => {
    await expect(as(B, ins(B, 'asif'))).rejects.toThrow();
  });
  it('a member cannot add stats in somebody else\'s name', async () => {
    await expect(as(B, ins(A, 'sabab'))).rejects.toThrow();
  });
  it('a suspended (pending) account can neither add nor read', async () => {
    await expect(as(D, ins(D, 'rafi'))).rejects.toThrow();
    expect((await as(D, 'select * from public.friendly_matches')).rows).toHaveLength(0);
  });
  it('anonymous users are locked out', async () => {
    await expect(as(null, 'select * from public.friendly_matches')).rejects.toThrow();
  });
  it('result must match the score', async () => {
    await expect(as(B, `insert into public.friendly_matches (player_slug, submitted_by, opponent, result, goals_for, goals_against) values ('sabab','${B}','X','W',1,2)`)).rejects.toThrow();
  });
  it('an internal match creates one mirrored row with the result swapped', async () => {
    await as(A, ins(A, 'asif', 'opponent_slug, internal|\'sabab\', true').replace("'Rivals'", "'Sabab'"));
    const r = await db.query<{ player_slug: string; result: string; goals_for: number; mirror_of: string | null }>(
      "select player_slug, result, goals_for, mirror_of from public.friendly_matches where internal order by mirror_of nulls first");
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0].result).toBe('W');
    expect(r.rows[1]).toMatchObject({ player_slug: 'sabab', result: 'L', goals_for: 1 });
    expect(r.rows[1].mirror_of).not.toBeNull();
  });
  it('totals use (W + D/2) / P and overall counts an internal match once', async () => {
    await as(B, `insert into public.friendly_matches (player_slug, submitted_by, opponent, result, goals_for, goals_against) values ('sabab','${B}','Y','D',2,2)`);
    const t = await as(B, "select played, wins, draws, losses, win_rate from public.friendly_player_totals where player_slug='sabab'");
    // sabab: W (3-1), L (mirror), D -> P3 W1 D1 L1 -> (1 + .5)/3 = 50.0
    expect(t.rows[0]).toMatchObject({ played: 3, wins: 1, draws: 1, losses: 1 });
    expect(Number((t.rows[0] as { win_rate: string }).win_rate)).toBe(50);
    const o = await as(B, 'select played from public.friendly_overall');
    expect((o.rows[0] as { played: number }).played).toBe(3); // 2 plain sabab matches + 1 internal counted once
  });
  it('you can undo your own entry, not someone else\'s; deleting an internal match removes its mirror', async () => {
    await as(B, "delete from public.friendly_matches where opponent='Y'");
    expect((await db.query("select 1 from public.friendly_matches where opponent='Y'")).rows).toHaveLength(0);
    await as(B, "delete from public.friendly_matches where opponent='Sabab'"); // A's row: B may not delete it
    expect((await db.query("select 1 from public.friendly_matches where internal")).rows).toHaveLength(2);
    await as(A, "delete from public.friendly_matches where opponent='Sabab'");
    expect((await db.query("select 1 from public.friendly_matches where internal")).rows).toHaveLength(0);
  });
});

describe('memories RLS', () => {
  beforeAll(async () => { await db.exec(readFileSync('supabase/migrations/0004_memories.sql', 'utf8')); });
  const ins = (u: string, p: string) => `insert into public.memories (uploaded_by, path) values ('${u}','${p}')`;
  it('anon cannot read or write', async () => {
    await expect(as(null, 'select * from public.memories')).rejects.toThrow();
    await expect(as(null, ins(B, 'x'))).rejects.toThrow();
  });
  it('a member adds a photo under their own id only', async () => {
    await as(B, ins(B, `${B}/1.webp`));
    await expect(as(B, ins(A, `${A}/2.webp`))).rejects.toThrow();
  });
  it('members see all photos; only the owner or an admin deletes', async () => {
    await as(A, ins(A, `${A}/3.webp`));
    expect((await as(B, 'select id from public.memories')).rows).toHaveLength(2);
    await as(B, `delete from public.memories where uploaded_by='${A}'`);
    expect((await as(A, 'select id from public.memories')).rows).toHaveLength(2);
    await as(A, `delete from public.memories where uploaded_by='${B}'`); // admin
    expect((await as(A, 'select id from public.memories')).rows).toHaveLength(1);
  });
  it('a suspended account sees nothing', async () => {
    await db.exec(`update public.profiles set role='pending' where id='${B}'`);
    expect((await as(B, 'select id from public.memories')).rows).toHaveLength(0);
    await db.exec(`update public.profiles set role='member' where id='${B}'`);
  });
});
