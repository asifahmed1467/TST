/* TEST-ONLY fake of the small part of supabase-js this app uses, kept in memory + localStorage.
 * It exists so the screens can be clicked through on a phone without a Supabase project.
 * It is compiled in ONLY when the build is run with VITE_MOCK_BACKEND=1 and is not the real database:
 * it does not test Row Level Security (tests/db/rls.test.ts does that). MOCK_BACKEND_MARKER */
import type { SupabaseClient } from '@supabase/supabase-js';

type Row = Record<string, unknown>;
interface DB { users: { id: string; email: string; password: string; meta: Row }[]; profiles: Row[]; friendly_matches: Row[]; memories?: Row[]; files?: Record<string, string>; session: string | null }
const KEY = 'tst.mock.db';
const CODE = '123456';
const uuid = () => crypto.randomUUID();

function load(): DB {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) as DB; } catch { /* fresh */ }
  const id = uuid();
  return {
    users: [{ id, email: 'admin@test.local', password: 'password123', meta: {} }],
    profiles: [{ id, email: 'admin@test.local', display_name: 'Test Admin', role: 'admin', is_other: false, player_slug: 'asif', created_at: new Date().toISOString() }],
    friendly_matches: [], session: null,
  };
}
const db = load();
db.memories ??= []; db.files ??= {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* full */ } };
const err = (message: string, code?: string) => ({ message, code });

const me = () => db.users.find((u) => u.id === db.session) ?? null;
const myProfile = () => db.profiles.find((p) => p.id === db.session) as Row | undefined;
const isAdmin = () => myProfile()?.role === 'admin';
const isMember = () => ['member', 'admin'].includes(String(myProfile()?.role));
const session = () => { const u = me(); return u ? { access_token: 'mock', user: { id: u.id, email: u.email, identities: [{}] } } : null; };

const listeners = new Set<(e: string, s: unknown) => void>();
const emit = (e: string) => listeners.forEach((l) => l(e, session()));

const winRate = (w: number, d: number, p: number) => (p ? Math.round(((w + d / 2) / p) * 1000) / 10 : 0);
function totals(rows: Row[]) {
  const by = new Map<string, Row[]>();
  rows.forEach((r) => by.set(String(r.player_slug), [...(by.get(String(r.player_slug)) ?? []), r]));
  return [...by.entries()].map(([slug, m]) => {
    const c = (x: string) => m.filter((r) => r.result === x).length;
    const s = (k: string) => m.reduce((a, r) => a + Number(r[k]), 0);
    return { player_slug: slug, played: m.length, wins: c('W'), draws: c('D'), losses: c('L'), goals_for: s('goals_for'), goals_against: s('goals_against'), goals: s('player_goals'), assists: s('player_assists'), win_rate: winRate(c('W'), c('D'), m.length) };
  });
}
function overall() {
  const m = db.friendly_matches.filter((r) => !r.mirror_of);
  const c = (x: string) => m.filter((r) => r.result === x).length;
  const s = (k: string) => m.reduce((a, r) => a + Number(r[k]), 0);
  return { played: m.length, wins: c('W'), draws: c('D'), losses: c('L'), goals_for: s('goals_for'), goals_against: s('goals_against'), win_rate: winRate(c('W'), c('D'), m.length) };
}

class Q implements PromiseLike<{ data: unknown; error: unknown }> {
  private op: 'select' | 'insert' | 'delete' = 'select';
  private filters: [string, unknown][] = [];
  private ord: [string, boolean] | null = null;
  private lim = Infinity;
  private payload: Row = {};
  private mode: 'many' | 'maybe' | 'one' = 'many';
  constructor(private table: string) {}
  select() { return this; }
  insert(p: Row) { this.op = 'insert'; this.payload = p; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(c: string, v: unknown) { this.filters.push([c, v]); return this; }
  order(c: string, o?: { ascending?: boolean }) { this.ord = [c, o?.ascending !== false]; return this; }
  limit(n: number) { this.lim = n; return this; }
  maybeSingle() { this.mode = 'maybe'; return this; }
  single() { this.mode = 'one'; return this; }
  then<A, B>(ok?: ((v: { data: unknown; error: unknown }) => A | PromiseLike<A>) | null, bad?: ((r: unknown) => B | PromiseLike<B>) | null) {
    return new Promise<{ data: unknown; error: unknown }>((res) => setTimeout(() => res(this.run()), 120)).then(ok, bad);
  }
  private source(): Row[] {
    if (this.table === 'friendly_overall') return [overall()];
    if (this.table === 'friendly_player_totals') return totals(db.friendly_matches);
    if (this.table === 'profiles') return db.profiles.filter((p) => isAdmin() || p.id === db.session);
    if (this.table === 'memories') return db.memories!;
    return db.friendly_matches;
  }
  private runMemories(): { data: unknown; error: unknown } {
    const list = db.memories!;
    if (!isMember()) return this.op === 'select' ? { data: [], error: null } : { data: null, error: err('permission denied', '42501') };
    if (this.op === 'insert') {
      const p = this.payload as Row;
      if (p.uploaded_by !== db.session) return { data: null, error: err('new row violates row-level security policy', '42501') };
      const row: Row = { caption: null, width: null, height: null, created_at: new Date().toISOString(), ...p, id: String(p.id ?? uuid()) };
      list.push(row); save();
      return { data: { id: row.id }, error: null };
    }
    const hit = list.filter((r) => this.filters.every(([c, v]) => r[c] === v));
    if (this.op === 'delete') {
      const ids = new Set(hit.filter((r) => r.uploaded_by === db.session || isAdmin()).map((r) => r.id));
      list.splice(0, list.length, ...list.filter((r) => !ids.has(r.id))); save();
      return { data: null, error: null };
    }
    let rows = hit;
    if (this.ord) { const [c, asc] = this.ord; rows = [...rows].sort((a, b) => (String(a[c]) < String(b[c]) ? -1 : 1) * (asc ? 1 : -1)); }
    return { data: rows.slice(0, this.lim), error: null };
  }
  private run(): { data: unknown; error: unknown } {
    if (!db.session) return { data: null, error: err('permission denied') };
    if (this.table === 'memories') return this.runMemories();
    if (this.table === 'friendly_matches' && !isMember()) return this.op === 'select' ? { data: [], error: null } : { data: null, error: err('permission denied', '42501') };
    if (this.op === 'insert') {
      const p = this.payload as Row;
      const mine = myProfile();
      if (this.table !== 'friendly_matches' || !isMember() || p.submitted_by !== db.session || (!isAdmin() && p.player_slug !== mine?.player_slug)) return { data: null, error: err('new row violates row-level security policy', '42501') };
      const id = String(p.id ?? uuid());
      if (db.friendly_matches.some((r) => r.id === id)) return { data: null, error: err('duplicate key', '23505') };
      const row: Row = { mirror_of: null, screenshot_path: null, player_goals: 0, player_assists: 0, created_at: new Date().toISOString(), ...p, id };
      db.friendly_matches.push(row);
      if (row.internal && row.opponent_slug) {
        db.friendly_matches.push({ id: uuid(), player_slug: row.opponent_slug, submitted_by: row.submitted_by, match_date: row.match_date, opponent: row.player_slug, opponent_slug: row.player_slug,
          result: row.result === 'W' ? 'L' : row.result === 'L' ? 'W' : 'D', goals_for: row.goals_against, goals_against: row.goals_for, player_goals: 0, player_assists: 0, internal: true, mirror_of: id, screenshot_path: null, created_at: row.created_at });
      }
      save();
      return { data: { id }, error: null };
    }
    let rows = this.source().filter((r) => this.filters.every(([c, v]) => r[c] === v));
    if (this.op === 'delete') {
      const ids = new Set(rows.filter((r) => !r.mirror_of && (r.submitted_by === db.session || isAdmin())).map((r) => r.id));
      db.friendly_matches.splice(0, db.friendly_matches.length, ...db.friendly_matches.filter((r) => !ids.has(r.id) && !ids.has(r.mirror_of)));
      save();
      return { data: null, error: null };
    }
    if (this.ord) { const [c, asc] = this.ord; rows = [...rows].sort((a, b) => (String(a[c]) < String(b[c]) ? -1 : 1) * (asc ? 1 : -1)); }
    rows = rows.slice(0, this.lim);
    if (this.mode === 'many') return { data: rows, error: null };
    return rows[0] ? { data: rows[0], error: null } : { data: null, error: this.mode === 'one' ? err('no rows') : null };
  }
}

export function createMockSupabase(): SupabaseClient {
  const client = {
    auth: {
      getSession: async () => ({ data: { session: session() }, error: null }),
      onAuthStateChange: (cb: (e: string, s: unknown) => void) => {
        listeners.add(cb);
        return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
      },
      signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
        const u = db.users.find((x) => x.email === email.toLowerCase() && x.password === password);
        if (!u) return { data: {}, error: err('Invalid login credentials') };
        db.session = u.id; save(); emit('SIGNED_IN');
        return { data: { session: session() }, error: null };
      },
      signUp: async ({ email, password, options }: { email: string; password: string; options?: { data?: Row } }) => {
        const e = email.toLowerCase();
        if (db.users.some((u) => u.email === e)) return { data: { user: { identities: [] } }, error: null };
        const id = uuid();
        (window as unknown as { __pending?: Row }).__pending = { id, e, password, meta: options?.data ?? {} };
        try { sessionStorage.setItem('tst.mock.pending', JSON.stringify({ id, e, password, meta: options?.data ?? {} })); } catch { /* ignore */ }
        return { data: { user: { id, identities: [{}] } }, error: null };
      },
      resetPasswordForEmail: async (email: string) => {
        const u = db.users.find((x) => x.email === email.toLowerCase());
        try { sessionStorage.setItem('tst.mock.recovery', u?.id ?? ''); } catch { /* ignore */ }
        return { data: {}, error: null };
      },
      updateUser: async ({ password }: { password: string }) => {
        const u = me(); if (!u) return { data: {}, error: err('not signed in') };
        u.password = password; save(); return { data: { user: u }, error: null };
      },
      verifyOtp: async ({ token, type }: { email: string; token: string; type?: string }) => {
        if (type === 'recovery') {
          const id = sessionStorage.getItem('tst.mock.recovery');
          if (token !== CODE || !id) return { data: {}, error: err('Token has expired or is invalid') };
          db.session = id; save(); emit('SIGNED_IN');
          return { data: { session: session() }, error: null };
        }
        const raw = sessionStorage.getItem('tst.mock.pending');
        if (token !== CODE || !raw) return { data: {}, error: err('Token has expired or is invalid') };
        const p = JSON.parse(raw) as { id: string; e: string; password: string; meta: Row };
        db.users.push({ id: p.id, email: p.e, password: p.password, meta: p.meta });
        const taken = db.profiles.some((x) => x.player_slug === p.meta.player_slug);
        db.profiles.push({ id: p.id, email: p.e, display_name: p.meta.display_name || null, role: 'member', is_other: p.meta.other === 'true', player_slug: taken ? null : p.meta.player_slug || null, created_at: new Date().toISOString() });
        db.session = p.id; save(); sessionStorage.removeItem('tst.mock.pending'); emit('SIGNED_IN');
        return { data: { session: session() }, error: null };
      },
      resend: async () => ({ data: {}, error: null }),
      signOut: async () => { db.session = null; save(); emit('SIGNED_OUT'); return { error: null }; },
    },
    from: (t: string) => new Q(t),
    rpc: async (fn: string, a: Row = {}) => {
      await new Promise((r) => setTimeout(r, 120));
      if (fn === 'taken_players') return { data: db.profiles.map((p) => p.player_slug).filter(Boolean), error: null };
      if (!db.session) return { data: null, error: err('not signed in') };
      if (fn === 'claim_player') {
        if (db.profiles.some((p) => p.player_slug === a.p_slug)) return { data: null, error: err('that player is already linked to another account') };
        (myProfile() as Row).player_slug = a.p_slug; save(); return { data: null, error: null };
      }
      if (fn === 'set_role') {
        if (!isAdmin()) return { data: null, error: err('admins only') };
        const t = db.profiles.find((p) => p.id === a.p_user);
        if (a.p_role !== 'admin' && t?.role === 'admin' && db.profiles.filter((p) => p.role === 'admin').length <= 1) return { data: null, error: err('cannot remove the last admin') };
        if (t) t.role = a.p_role; save(); return { data: null, error: null };
      }
      if (fn === 'release_player') { if (!isAdmin()) return { data: null, error: err('admins only') }; const t = db.profiles.find((p) => p.id === a.p_user); if (t) t.player_slug = null; save(); return { data: null, error: null }; }
      if (fn === 'delete_my_account') {
        const id = db.session; db.users.splice(0, db.users.length, ...db.users.filter((u) => u.id !== id)); db.profiles.splice(0, db.profiles.length, ...db.profiles.filter((p) => p.id !== id));
        db.friendly_matches.splice(0, db.friendly_matches.length, ...db.friendly_matches.filter((m) => m.submitted_by !== id)); db.session = null; save(); emit('SIGNED_OUT');
        return { data: null, error: null };
      }
      return { data: null, error: err('unknown function') };
    },
    storage: { from: () => ({
      upload: async (path: string, blob: Blob) => {
        const url = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(blob); });
        db.files![path] = url; save();
        return { data: {}, error: null };
      },
      list: async (folder: string) => ({ data: Object.keys(db.files!).filter((k) => k.startsWith(folder + '/')).map((k) => ({ name: k.slice(folder.length + 1) })), error: null }),
      remove: async (paths: string[]) => { paths.forEach((x) => delete db.files![x]); save(); return { data: [], error: null }; },
      createSignedUrl: async (path: string) => ({ data: { signedUrl: db.files![path] ?? 'about:blank' }, error: null }),
      createSignedUrls: async (paths: string[]) => ({ data: paths.map((path) => ({ path, signedUrl: db.files![path] ?? null, error: null })), error: null }),
    }) },
  };
  return client as unknown as SupabaseClient;
}
