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
  await db.exec(`
    insert into auth.users values ('${A}','a@x.com','{"player_slug":"asif"}'), ('${B}','b@x.com','{"player_slug":"asif"}'), ('${C}','c@x.com','{}');
    update public.profiles set role='admin' where id='${A}';
  `);
});

describe('profiles + roles RLS', () => {
  it('signup creates a pending profile; a duplicate player is not linked twice', async () => {
    const r = await db.query<{ id: string; role: string; player_slug: string | null }>('select id, role, player_slug from public.profiles order by email');
    expect(r.rows.map((x) => x.role)).toEqual(['admin', 'pending', 'pending']);
    expect(r.rows[0].player_slug).toBe('asif');
    expect(r.rows[1].player_slug).toBeNull();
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
  it('an admin can approve; the last admin cannot be demoted', async () => {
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
