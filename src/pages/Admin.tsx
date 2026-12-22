// /admin — admin console: edit every player, add/hide players, and moderate news and match entries.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PageMeta } from '@/components/ui/PageMeta';
import { players as base } from '@/data/players';
import { mergePlayers, type PlayerEdit } from '@/data/playerMerge';
import { fetchNews, timeAgo, prepareImage, type NewsPost } from '@/lib/news';
import { fetchSubmitted, type SubmittedMatch } from '@/lib/stats';
import { useAuthStore } from '@/store/useAuthStore';
import { usePlayerEditsStore } from '@/store/usePlayerEditsStore';
import type { Player, Position, Tier } from '@/types/player';

const POSITIONS: Position[] = ['GK', 'CB', 'LB', 'RB', 'DMF', 'CMF', 'AMF', 'LMF', 'RMF', 'LWF', 'RWF', 'SS', 'CF'];
const TIERS: Tier[] = ['legend', 'elite', 'pro', 'rising'];
const STATS = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'] as const;
const inp = 'glass min-h-11 w-full px-3 text-sm text-text-hi placeholder:text-text-mid focus:outline-none focus-visible:ring-2 focus-visible:ring-aura-1';

async function api(method: string, url: string, body?: unknown): Promise<Record<string, unknown>> {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const d = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) throw new Error(String(d.error ?? 'Request failed'));
  return d;
}

function Field({ label, hint, children, wide }: { label: string; hint?: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-text-mid">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-text-mid">{hint}</span> : null}
    </label>
  );
}
const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset className="glass p-4 sm:p-5">
    <legend className="px-2 font-display text-xs font-bold uppercase tracking-[0.16em] text-aura-1">{title}</legend>
    <div className="grid gap-4 sm:grid-cols-2">{children}</div>
  </fieldset>
);

type Draft = Partial<Player> & { stats: NonNullable<Player['stats']> };

function PlayerEditor({ initial, isNew, edited, hidden: wasHidden, onDone, onBack }: { initial: Draft; isNew: boolean; edited: boolean; hidden: boolean; onDone: (msg: string) => void; onBack: () => void }) {
  const [d, setD] = useState<Draft>(initial);
  const [hidden, setHidden] = useState(wasHidden);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { setD(initial); setHidden(wasHidden); setErr(''); }, [initial, wasHidden]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const num = (k: 'jerseyNumber' | 'overall' | 'verified') => (e: React.ChangeEvent<HTMLInputElement>) => set(k, e.target.value === '' ? undefined : Number(e.target.value));

  async function save() {
    setBusy(true); setErr('');
    try {
      const data = {
        name: d.name, gamertag: d.gamertag ?? '', role: d.role ?? '', position: d.position, tier: d.tier, jerseyNumber: d.jerseyNumber, overall: d.overall,
        featured: !!d.featured, stats: d.stats, country: d.country ?? '', preferredFoot: d.preferredFoot ?? '', playStyle: d.playStyle ?? '', signatureSkill: d.signatureSkill ?? '',
        quote: d.quote ?? '', bio: d.bio ?? '', joined: d.joined ?? '', uid: d.uid ?? '', device: d.device ?? '', verified: d.verified ?? 0, freeAgent: !!d.freeAgent,
        photo: d.photo ?? '', socials: d.socials ?? {},
      };
      await api('PUT', '/api/players', { slug: d.slug, data, hidden, isNew });
      await usePlayerEditsStore.getState().load();
      onDone(`${d.name} saved.`);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  async function revert() {
    if (!confirm(isNew ? `Delete ${d.name}? This removes the player.` : `Revert ${d.name} to the built-in data?`)) return;
    setBusy(true);
    try { await api('DELETE', `/api/players?slug=${d.slug}`); await usePlayerEditsStore.getState().load(); onDone(isNew ? 'Player removed.' : 'Reverted to default.'); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  async function upload(f?: File) {
    if (!f) return;
    setErr('');
    try { const image = await prepareImage(f); const r = await api('POST', '/api/players', { image }); set('photo', String(r.url)); }
    catch (e) { setErr((e as Error).message); }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(); }} className="grid gap-4">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onBack} className="min-h-11 rounded-xl border border-white/15 px-3 text-sm text-text-mid lg:hidden">← Players</button>
        <h2 className="font-display text-xl font-black uppercase text-text-hi">{isNew ? 'Add player' : d.name}</h2>
        {edited && !isNew ? <span className="rounded-full bg-aura-1/20 px-2 py-0.5 text-[11px] font-bold uppercase text-aura-1">edited</span> : null}
      </div>

      <Group title="Basics">
        <Field label="Full name"><input required minLength={2} className={inp} value={d.name ?? ''} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="Gamertag"><input className={inp} value={d.gamertag ?? ''} onChange={(e) => set('gamertag', e.target.value)} /></Field>
        <Field label="Role" hint="e.g. Captain, Mastermind"><input className={inp} value={d.role ?? ''} onChange={(e) => set('role', e.target.value)} /></Field>
        <Field label="Position"><select className={inp} value={d.position ?? 'CF'} onChange={(e) => set('position', e.target.value as Position)}>{POSITIONS.map((p) => <option key={p}>{p}</option>)}</select></Field>
        <Field label="Shirt number"><input type="number" min={0} max={999} className={inp} value={d.jerseyNumber ?? ''} onChange={num('jerseyNumber')} required /></Field>
        <Field label="Tier"><select className={inp} value={d.tier ?? 'pro'} onChange={(e) => set('tier', e.target.value as Tier)}>{TIERS.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Overall rating (1-99)"><input type="number" min={1} max={99} className={inp} value={d.overall ?? ''} onChange={num('overall')} required /></Field>
        <Field label="Featured on home"><input type="checkbox" className="h-6 w-6 accent-[var(--aura-1)]" checked={!!d.featured} onChange={(e) => set('featured', e.target.checked)} /></Field>
      </Group>

      <Group title="Ratings (1-99)">
        {STATS.map((k) => (
          <Field key={k} label={`${k} · ${d.stats[k]}`}>
            <input type="range" min={1} max={99} className="w-full accent-[var(--aura-1)]" value={d.stats[k]} onChange={(e) => set('stats', { ...d.stats, [k]: Number(e.target.value) })} />
          </Field>
        ))}
      </Group>

      <Group title="Profile">
        <Field label="Country"><input className={inp} value={d.country ?? ''} onChange={(e) => set('country', e.target.value)} /></Field>
        <Field label="Preferred foot"><select className={inp} value={d.preferredFoot ?? ''} onChange={(e) => set('preferredFoot', (e.target.value || undefined) as Player['preferredFoot'])}><option value="">Not set</option><option>Left</option><option>Right</option><option>Both</option></select></Field>
        <Field label="Play style"><input className={inp} value={d.playStyle ?? ''} onChange={(e) => set('playStyle', e.target.value)} /></Field>
        <Field label="Signature skill"><input className={inp} value={d.signatureSkill ?? ''} onChange={(e) => set('signatureSkill', e.target.value)} /></Field>
        <Field label="Quote" wide><input maxLength={200} className={inp} value={d.quote ?? ''} onChange={(e) => set('quote', e.target.value)} /></Field>
        <Field label="Bio" hint="Leave empty to use the auto-written bio from stats." wide><textarea rows={4} maxLength={700} className={`${inp} py-2`} value={d.bio ?? ''} onChange={(e) => set('bio', e.target.value)} /></Field>
      </Group>

      <Group title="Registration">
        <Field label="Game UID"><input className={inp} value={d.uid ?? ''} onChange={(e) => set('uid', e.target.value)} /></Field>
        <Field label="Device"><input className={inp} value={d.device ?? ''} onChange={(e) => set('device', e.target.value)} /></Field>
        <Field label="Joined"><input className={inp} placeholder="2025-06" value={d.joined ?? ''} onChange={(e) => set('joined', e.target.value)} /></Field>
        <Field label="Verified level (0-3)"><input type="number" min={0} max={3} className={inp} value={d.verified ?? 0} onChange={num('verified')} /></Field>
        <Field label="Free agent"><input type="checkbox" className="h-6 w-6 accent-[var(--aura-1)]" checked={!!d.freeAgent} onChange={(e) => set('freeAgent', e.target.checked)} /></Field>
      </Group>

      <Group title="Photo and links">
        <Field label="Photo link" hint="https link or a /path" wide><input className={inp} value={d.photo ?? ''} onChange={(e) => set('photo', e.target.value)} /></Field>
        <Field label="Or upload a photo (max 2 MB)" wide><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void upload(e.target.files?.[0])} className="block w-full text-sm text-text-mid file:mr-3 file:min-h-11 file:rounded-xl file:border-0 file:bg-white/10 file:px-4 file:text-xs file:font-bold file:uppercase file:text-text-hi" /></Field>
        {(['facebook', 'youtube', 'tiktok'] as const).map((k) => (
          <Field key={k} label={k}><input className={inp} placeholder="https://…" value={d.socials?.[k] ?? ''} onChange={(e) => set('socials', { ...d.socials, [k]: e.target.value })} /></Field>
        ))}
      </Group>

      <Group title="Visibility">
        <Field label="Hide this player from the site" wide><input type="checkbox" className="h-6 w-6 accent-[var(--aura-1)]" checked={hidden} onChange={(e) => setHidden(e.target.checked)} /></Field>
      </Group>

      <div className="sticky bottom-3 z-10 glass glass--blur flex flex-wrap items-center gap-3 p-3">
        <button disabled={busy} className="btn-primary min-h-11 px-6 font-display text-sm font-bold uppercase tracking-wider disabled:opacity-60">{busy ? 'Saving…' : 'Save changes'}</button>
        {(edited || isNew) ? <button type="button" disabled={busy} onClick={() => void revert()} className="min-h-11 rounded-xl border border-white/15 px-4 text-sm text-text-mid hover:text-text-hi">{isNew ? 'Delete player' : 'Revert to default'}</button> : null}
        <p role="alert" className="text-sm text-aura-3">{err}</p>
      </div>
    </form>
  );
}

const blank = (): Draft => ({ slug: '', name: '', position: 'CF', jerseyNumber: 0, tier: 'rising', overall: 60, stats: { pace: 60, shooting: 60, passing: 60, dribbling: 60, defending: 60, physical: 60 } });

function PlayersTab({ toast }: { toast: (m: string) => void }) {
  const edits = usePlayerEditsStore((s) => s.edits);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const list = useMemo(() => {
    const visibleEdits: PlayerEdit[] = edits.map((e) => ({ ...e, hidden: false }));
    return mergePlayers(base, visibleEdits);
  }, [edits]);
  const byEdit = useMemo(() => new Map(edits.map((e) => [e.slug, e])), [edits]);
  const shown = list.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
  const cur = sel === '__new' ? blank() : list.find((p) => p.slug === sel);
  const e = sel && sel !== '__new' ? byEdit.get(sel) : undefined;

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
      <aside className={`${sel ? 'hidden lg:block' : ''}`}>
        <div className="flex gap-2">
          <input value={q} onChange={(x) => setQ(x.target.value)} placeholder="Search players…" aria-label="Search players" className={inp} />
          <button type="button" onClick={() => setSel('__new')} className="btn-primary min-h-11 shrink-0 px-4 text-xs font-bold uppercase">+ Add</button>
        </div>
        <ul className="mt-3 max-h-[70vh] space-y-1.5 overflow-y-auto pr-1">
          {shown.map((p) => {
            const ed = byEdit.get(p.slug);
            return (
              <li key={p.slug}>
                <button type="button" onClick={() => setSel(p.slug)} aria-current={sel === p.slug}
                  className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border px-3 text-left transition-colors ${sel === p.slug ? 'border-aura-1/60 bg-white/10' : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'}`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-void-2 font-display text-sm font-bold text-text-mid">
                    {p.photo ? <img src={p.photo} alt="" loading="lazy" className="h-full w-full object-cover" /> : p.name.charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-text-hi">{p.name}</span>
                    <span className="block font-mono text-[11px] text-text-mid">{p.position} · #{p.jerseyNumber} · {p.overall}</span>
                  </span>
                  {ed?.hidden ? <span className="rounded-full bg-aura-3/20 px-2 text-[10px] font-bold uppercase text-aura-3">hidden</span> : ed ? <span className="h-2 w-2 rounded-full bg-aura-1" title="edited" /> : null}
                </button>
              </li>
            );
          })}
          {!shown.length ? <li className="p-3 text-sm text-text-mid">No players match.</li> : null}
        </ul>
      </aside>
      <div className={sel ? '' : 'hidden lg:block'}>
        {cur ? (
          <PlayerEditor key={sel} initial={cur as Draft} isNew={sel === '__new'} edited={!!e && !e.isNew || !!e?.isNew} hidden={!!e?.hidden}
            onBack={() => setSel(null)} onDone={(m) => { toast(m); if (m.includes('removed') || m.includes('Reverted')) setSel(null); }} />
        ) : <p className="glass p-8 text-center text-text-mid">Pick a player on the left to edit their details, or add a new one.</p>}
      </div>
    </div>
  );
}

function Moderation({ toast }: { toast: (m: string) => void }) {
  const [news, setNews] = useState<NewsPost[] | null>(null);
  const [matches, setMatches] = useState<SubmittedMatch[] | null>(null);
  const load = useCallback(() => { void fetchNews().then(setNews).catch(() => setNews([])); void fetchSubmitted().then(setMatches).catch(() => setMatches([])); }, []);
  useEffect(load, [load]);
  async function del(kind: 'news' | 'stats', id: string) {
    if (!confirm('Delete this entry?')) return;
    try { await api('DELETE', `/api/${kind}?id=${id}`); toast('Deleted.'); load(); } catch (e) { toast((e as Error).message); }
  }
  const btn = 'min-h-11 rounded-xl border border-aura-3/40 px-3 text-xs font-bold uppercase text-aura-3 hover:bg-aura-3/10';
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section aria-labelledby="mod-news">
        <h2 id="mod-news" className="font-display text-lg font-black uppercase text-text-hi">News posts</h2>
        <ul className="mt-3 space-y-2">
          {news?.map((n) => (
            <li key={n.id} className="glass flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1"><p className="truncate text-sm text-text-hi">{n.headline}</p><p className="font-mono text-[11px] text-text-mid">{n.name} · {timeAgo(n.createdAt)}</p></div>
              <button type="button" className={btn} onClick={() => void del('news', n.id)}>Delete</button>
            </li>
          ))}
          {news && !news.length ? <li className="text-sm text-text-mid">No posts yet.</li> : null}
        </ul>
      </section>
      <section aria-labelledby="mod-stats">
        <h2 id="mod-stats" className="font-display text-lg font-black uppercase text-text-hi">Match entries</h2>
        <ul className="mt-3 space-y-2">
          {matches?.map((m) => (
            <li key={m.id} className="glass flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1"><p className="truncate text-sm text-text-hi">{m.player} {m.own}-{m.opp} {m.opponent} <span className="text-text-mid">({m.result}{m.counted ? '' : ', not counted'})</span></p><p className="font-mono text-[11px] text-text-mid">{m.date} · {timeAgo(m.createdAt)}</p></div>
              {m.image ? <a href={m.image} target="_blank" rel="noreferrer" className="text-xs text-aura-2 underline">proof</a> : null}
              <button type="button" className={btn} onClick={() => void del('stats', m.id)}>Delete</button>
            </li>
          ))}
          {matches && !matches.length ? <li className="text-sm text-text-mid">No entries yet.</li> : null}
        </ul>
      </section>
    </div>
  );
}

interface AccountRow { id: number; email: string; name: string; role: string; playerSlug: string | null; verified: boolean }
function UsersTab({ toast }: { toast: (m: string) => void }) {
  const [rows, setRows] = useState<AccountRow[] | null>(null);
  const [q, setQ] = useState('');
  const roster = useMemo(() => base.slice().sort((a, b) => a.name.localeCompare(b.name)), []);
  const load = useCallback(() => { api('GET', '/api/users').then((d) => setRows(d.users as AccountRow[])).catch((e: Error) => toast(e.message)); }, [toast]);
  useEffect(() => { load(); }, [load]);
  async function link(id: number, playerSlug: string) {
    try { await api('PUT', '/api/users', { id, playerSlug }); toast('Saved'); load(); } catch (e) { toast((e as Error).message); }
  }
  async function remove(id: number) {
    if (!confirm('Delete this account? Their posts stay.')) return;
    try { await api('DELETE', `/api/users?id=${id}`); toast('Account deleted'); load(); } catch (e) { toast((e as Error).message); }
  }
  const shown = (rows ?? []).filter((r) => !q || `${r.name} ${r.email}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <section aria-label="Accounts">
      <p className="mb-3 text-sm text-text-mid">Link an account to its squad player. Players can only add stats for the player they are linked to; admins can add for anyone.</p>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" className={`${inp} mb-4 max-w-sm`} />
      {!rows ? <p className="text-text-mid" aria-busy>Loading…</p> : (
        <ul className="grid gap-3">
          {shown.map((r) => (
            <li key={r.id} className="glass grid items-center gap-3 p-4 md:grid-cols-[1.2fr_1fr_auto]">
              <div className="min-w-0"><p className="truncate font-semibold text-text-hi">{r.name} {r.role === 'admin' ? <span className="text-xs text-aura-2">admin</span> : null}</p>
                <p className="truncate text-xs text-text-mid">{r.email} · {r.verified ? 'verified' : 'unverified'}</p></div>
              <select aria-label={`Linked player for ${r.name}`} value={r.playerSlug ?? ''} onChange={(e) => void link(r.id, e.target.value)} className={inp}>
                <option value="">Not linked</option>
                {roster.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
              </select>
              {r.role === 'admin' ? <span /> : <button type="button" onClick={() => void remove(r.id)} className="min-h-11 rounded-full border border-white/20 px-4 text-xs font-bold uppercase tracking-wider text-aura-3">Delete</button>}
            </li>
          ))}
          {!shown.length ? <li className="text-text-mid">No accounts found.</li> : null}
        </ul>
      )}
    </section>
  );
}

export default function Admin() {
  const { user, ready } = useAuthStore();
  const [tab, setTab] = useState<'players' | 'moderation' | 'users'>('players');
  const [msg, setMsg] = useState('');
  const toast = useCallback((m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3500); }, []);

  return (
    <main id="main" className="px-4 pb-24 pt-28 md:px-10">
      <PageMeta title="Admin console" description="Club administration." path="/admin" noindex />
      <div className="mx-auto max-w-6xl">
        <p className="eyebrow">Admin</p>
        <h1 className="page-h1 mt-3"><span className="aura-headline" data-text="Console">Console</span></h1>
        {!ready ? <p className="mt-8 text-text-mid" aria-busy>Checking your account…</p>
          : !user ? <p className="glass mt-8 p-6 text-text-mid">Please <Link className="text-text-hi underline decoration-aura-1 underline-offset-4" to="/login?next=/admin">log in</Link> as admin.</p>
          : user.role !== 'admin' ? <p className="glass mt-8 p-6 text-text-mid">This area is for the club admin only.</p>
          : (
            <>
              <div role="tablist" aria-label="Admin sections" className="glass mt-6 inline-flex p-1">
                {([['players', 'Players'], ['moderation', 'News & matches'], ['users', 'Accounts']] as const).map(([id, label]) => (
                  <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => setTab(id)}
                    className="min-h-11 rounded-[14px] px-5 font-display text-xs font-bold uppercase tracking-wider text-text-mid aria-selected:bg-white/10 aria-selected:text-text-hi">{label}</button>
                ))}
              </div>
              <div className="mt-6">{tab === 'players' ? <PlayersTab toast={toast} /> : tab === 'users' ? <UsersTab toast={toast} /> : <Moderation toast={toast} />}</div>
            </>
          )}
      </div>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[150] flex justify-center px-4">
        {msg ? <p className="glass glass--blur pointer-events-auto px-5 py-3 text-sm text-text-hi">{msg}</p> : null}
      </div>
    </main>
  );
}
