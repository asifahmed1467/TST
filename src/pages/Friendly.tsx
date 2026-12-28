import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { players } from '@/data/players';
import { useAuth } from '@/app/auth/AuthContext';
import { deleteMatch, getOverall, getRecent, getTotals, shotUrl, type Match } from '@/friendly/api';
import { Guard, card, page } from '@/friendly/Guard';
import { useAsync } from '@/friendly/useAsync';

const tabBtn = (on: boolean) => `min-h-12 flex-1 rounded-2xl text-sm font-bold uppercase tracking-wider ${on ? 'bg-[linear-gradient(90deg,#7c3aed,#06b6d4)] text-white' : 'bg-white/10 text-white/70'}`;
const nameOf = (slug: string) => players.find((p) => p.slug === slug)?.name ?? slug;

function Tile({ label, value, c }: { label: string; value: string | number; c: string }) {
  return <div className={card}><p className="font-mono text-3xl font-bold tabular-nums" style={{ color: c }}>{value}</p><p className="text-xs uppercase tracking-[0.16em] text-text-mid">{label}</p></div>;
}

function Overall() {
  const { data, error } = useAsync(getOverall, []);
  if (error) return <p className="text-red-300">{error}</p>;
  if (!data) return <p className="text-text-mid">Loading…</p>;
  return (
    <div className="grid grid-cols-2 gap-3">
      <Tile label="Played" value={data.played} c="var(--aura-1)" />
      <Tile label="Win rate" value={`${data.win_rate}%`} c="var(--aura-2)" />
      <Tile label="Won" value={data.wins} c="#6ee7b7" />
      <Tile label="Drawn" value={data.draws} c="var(--legend)" />
      <Tile label="Lost" value={data.losses} c="var(--aura-3)" />
      <Tile label="Goals" value={`${data.goals_for}–${data.goals_against}`} c="#fff" />
      <p className="col-span-2 text-xs text-text-mid">An Internal match between two TST players counts once here.</p>
    </div>
  );
}

function Players() {
  const { data, error } = useAsync(getTotals, []);
  if (error) return <p className="text-red-300">{error}</p>;
  if (!data) return <p className="text-text-mid">Loading…</p>;
  const by = new Map(data.map((t) => [t.player_slug, t]));
  const rows = players.map((p) => ({ p, t: by.get(p.slug) })).sort((a, b) => (b.t?.played ?? 0) - (a.t?.played ?? 0) || a.p.name.localeCompare(b.p.name));
  return (
    <ul className="flex flex-col gap-2">
      {rows.map(({ p, t }) => (
        <li key={p.slug}>
          <Link to={`/player/${p.slug}`} className="grid min-h-14 grid-cols-[1fr_auto] items-center gap-3 rounded-2xl border border-white/12 bg-white/[0.06] px-4 py-2">
            <span className="truncate text-white">{p.name}</span>
            <span className="text-right font-mono text-sm tabular-nums text-text-mid">{t ? `${t.played}P ${t.wins}-${t.draws}-${t.losses} · ${t.goals}G ${t.assists}A · ${t.win_rate}%` : 'No friendlies yet'}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function MatchRow({ m, canDelete, onDeleted }: { m: Match; canDelete: boolean; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);
  const c = m.result === 'W' ? 'text-emerald-300' : m.result === 'L' ? 'text-red-300' : 'text-amber-300';
  const open = async () => { if (m.screenshot_path) { const u = await shotUrl(m.screenshot_path); if (u) window.open(u, '_blank'); } };
  const del = async () => {
    if (!window.confirm('Remove this match?')) return;
    setBusy(true);
    try { await deleteMatch(m.id, m.screenshot_path); onDeleted(); } catch { setBusy(false); }
  };
  return (
    <li className={`${card} flex items-center justify-between gap-3 !py-3`}>
      <div className="min-w-0">
        <p className="truncate text-white"><b className={c}>{m.result}</b> {m.goals_for}–{m.goals_against} vs {m.opponent}
          {m.internal && <span className="ml-2 rounded-full bg-violet-500/30 px-2 py-0.5 text-[0.65rem] font-bold uppercase text-violet-100">Internal</span>}</p>
        <p className="truncate text-xs text-text-mid">{nameOf(m.player_slug)} · {m.match_date}{m.player_goals ? ` · ${m.player_goals}G` : ''}{m.player_assists ? ` · ${m.player_assists}A` : ''}</p>
      </div>
      <div className="flex shrink-0 gap-1">
        {m.screenshot_path && <button type="button" onClick={open} className="min-h-11 px-3 text-sm text-[color:var(--aura-2)] underline">Photo</button>}
        {canDelete && <button type="button" disabled={busy} onClick={del} className="min-h-11 px-3 text-sm text-red-300 underline">Remove</button>}
      </div>
    </li>
  );
}

function Recent() {
  const { profile } = useAuth();
  const { data, error, reload } = useAsync(() => getRecent(40), []);
  if (error) return <p className="text-red-300">{error}</p>;
  if (!data) return <p className="text-text-mid">Loading…</p>;
  if (!data.length) return <p className="text-text-mid">No friendly matches yet. Tap Add to put the first one in.</p>;
  return <ul className="flex flex-col gap-2">{data.map((m) => <MatchRow key={m.id} m={m} canDelete={!m.mirror_of && (m.submitted_by === profile?.id || profile?.role === 'admin')} onDeleted={reload} />)}</ul>;
}

function View() {
  const [tab, setTab] = useState<'overall' | 'players' | 'recent'>('overall');
  return (
    <main id="main" className={page}>
      <Helmet><title>Friendly stats</title></Helmet>
      <h1 className="font-display text-4xl font-black uppercase text-text-hi">Friendly</h1>
      <p className="mt-1 text-sm text-text-mid">Stats from friendly matches. Separate from the COBEG club record.</p>
      <div className="mt-5 flex gap-2" role="tablist">
        {(['overall', 'players', 'recent'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tabBtn(tab === t)} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      <div className="mt-5">{tab === 'overall' ? <Overall /> : tab === 'players' ? <Players /> : <Recent />}</div>
    </main>
  );
}

export default function Friendly() { return <Guard><View /></Guard>; }
