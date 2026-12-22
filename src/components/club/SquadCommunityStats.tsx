// Squad page: OVERALL / COBEG / EFOB switch with that community's club totals + per-player stats.
import { useMemo, useState } from 'react';
import { CountTiles, WdlBar } from '@/components/club/ClubBits';
import { PlayerMiniCard } from '@/components/club/PlayerMiniCard';
import { positionToGroup } from '@/data/selectors';
import type { PositionGroup } from '@/types/player';
import { PlayerAuraCard } from '@/components/club/PlayerAuraCard';
import { PlayerAuraCardLite } from '@/components/club/PlayerAuraCardLite';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { usePlayerEditsStore } from '@/store/usePlayerEditsStore';
import { useSubmitted } from '@/store/useSubmittedStore';
import { addLines } from '@/lib/stats';
import { cobegClub, efobClub, getPlayerCommunity, overallClub, winRate, type Line } from '@/data/community';

type Tab = 'overall' | 'cobeg' | 'efob';
const TABS: { id: Tab; label: string; tone: string }[] = [
  { id: 'overall', label: 'Overall', tone: 'var(--legend)' },
  { id: 'cobeg', label: 'COBEG', tone: 'var(--aura-1)' },
  { id: 'efob', label: 'eFOB', tone: 'var(--aura-2)' },
];
const CLUB: Record<Tab, Line> = { overall: overallClub, cobeg: cobegClub, efob: efobClub };

const isTouch = () => typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);

export function SquadCommunityStats() {
  const touch = useMemo(isTouch, []);
  const [tab, setTab] = useState<Tab>('overall');
  const editsVersion = usePlayerEditsStore((s) => s.version);
  const base = useMemo(() => getPlayerCommunity(), [editsVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const sub = useSubmitted(overallClub);
  const rows = useMemo(() => base.map((r) => ({ ...r, total: sub.bySlug[r.player.slug] ? addLines(r.total, sub.bySlug[r.player.slug]) : r.total })), [base, sub.bySlug]);
  const list = useMemo(
    () => rows.map((r) => ({ p: r.player, l: tab === 'overall' ? r.total : tab === 'cobeg' ? r.cobeg : r.efob }))
      .filter((x): x is { p: typeof x.p; l: Line } => !!x.l && x.l.played > 0)
      .sort((a, b) => b.l.played - a.l.played),
    [rows, tab],
  );
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<PositionGroup | null>(null);
  const [sort, setSort] = useState<'played' | 'rate' | 'name'>('played');
  const [view, setView] = useState<'compact' | 'detailed'>('compact');
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const f = list.filter(({ p }) => (!group || positionToGroup(p.position) === group) && (!needle || p.name.toLowerCase().includes(needle) || (p.gamertag ?? '').toLowerCase().includes(needle)));
    return f.sort((a, b) => sort === 'name' ? a.p.name.localeCompare(b.p.name) : sort === 'rate' ? winRate(b.l) - winRate(a.l) || b.l.played - a.l.played : b.l.played - a.l.played);
  }, [list, q, group, sort]);
  const club = tab === 'overall' ? sub.club : CLUB[tab];
  const tone = TABS.find((t) => t.id === tab)!.tone;

  return (
    <section aria-label="Squad stats by community" className="mt-10">
      <div role="tablist" aria-label="Community" className="glass inline-flex p-1">
        {TABS.map((t) => (
          <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className="min-h-11 rounded-[14px] px-5 font-display text-xs font-bold uppercase tracking-wider text-text-mid aria-selected:bg-white/10 aria-selected:text-text-hi"
            style={tab === t.id ? { boxShadow: `inset 0 0 0 1px ${t.tone}` } : undefined}>
            {t.label}
          </button>
        ))}
      </div>
      <GlassPanel className="mt-4 p-4 md:p-6" style={{ boxShadow: `0 0 60px -24px ${tone}` }}>
        <div key={tab}>
          <CountTiles items={[
            { label: 'Matches', value: club.played },
            { label: 'Wins', value: club.wins, tone: 'var(--aura-2)' },
            { label: 'Losses', value: club.losses, tone: 'var(--aura-3)' },
            { label: 'Win rate', value: Math.round(winRate(club)), suffix: '%', tone },
          ]} />
        </div>
        <WdlBar w={club.wins} d={club.draws} l={club.losses} className="mt-4" />
        <div className="mt-6 flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
          <label className="relative min-w-0 flex-1 md:max-w-sm">
            <span className="sr-only">Search players in {TABS.find((t) => t.id === tab)!.label}</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${TABS.find((t) => t.id === tab)!.label} players`}
              className="glass min-h-11 w-full px-4 text-text-hi placeholder:text-text-mid focus:outline-none focus-visible:ring-2 focus-visible:ring-aura-1" />
          </label>
          <div role="group" aria-label="Position" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
            {([[null, 'All'], ['FWD', 'Forwards'], ['MID', 'Midfield'], ['DEF', 'Defence'], ['GK', 'Keepers']] as const).map(([g, label]) => (
              <button key={label} type="button" aria-pressed={group === g} onClick={() => setGroup(g)}
                className="min-h-11 shrink-0 rounded-full border border-white/15 px-3.5 text-xs font-semibold uppercase tracking-wider text-text-mid aria-pressed:border-transparent aria-pressed:bg-white/15 aria-pressed:text-text-hi">{label}</button>
            ))}
          </div>
          <div className="flex gap-2 md:ml-auto">
            <label><span className="sr-only">Sort players</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="glass min-h-11 px-3 text-sm text-text-hi">
                <option value="played">Most matches</option><option value="rate">Best win rate</option><option value="name">Name A-Z</option>
              </select></label>
            <div role="group" aria-label="Card size" className="glass inline-flex p-1">
              {(['compact', 'detailed'] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                  className="min-h-9 rounded-xl px-3 text-xs font-bold uppercase tracking-wider text-text-mid aria-pressed:bg-white/15 aria-pressed:text-text-hi">{v === 'compact' ? 'Compact' : 'Detailed'}</button>
              ))}
            </div>
          </div>
        </div>
        <p className="mt-3 font-mono text-xs text-text-mid" role="status" aria-live="polite">{shown.length} of {list.length} players</p>
        {view === 'compact' ? (
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 md:gap-4 xl:grid-cols-5 2xl:grid-cols-6">
            {shown.map(({ p, l }, i) => <PlayerMiniCard key={`${tab}-${p.id}`} player={p} line={l} rank={i + 1} tone={tone} />)}
          </ul>
        ) : (
          <ul className="mt-6 grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" style={{ perspective: 1400 }}>
            {shown.map(({ p, l }, i) => touch
              ? <PlayerAuraCardLite key={`${tab}-${p.id}`} player={p} line={l} rank={i + 1} tone={tone} />
              : <PlayerAuraCard key={`${tab}-${p.id}`} player={p} line={l} rank={i + 1} tone={tone} index={i} />)}
          </ul>
        )}
        {!list.length ? <p className="p-3 text-sm text-text-mid">No player data for this community yet.</p> : !shown.length ? <p className="p-3 text-sm text-text-mid">No players match your search. <button type="button" className="underline underline-offset-4" onClick={() => { setQ(''); setGroup(null); }}>Clear filters</button></p> : null}
      </GlassPanel>
    </section>
  );
}

export default SquadCommunityStats;
