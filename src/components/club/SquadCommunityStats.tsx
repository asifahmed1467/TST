// Squad page: OVERALL / COBEG / EFOB switch with that community's club totals + per-player stats.
import { useMemo, useState } from 'react';
import { CountTiles, WdlBar } from '@/components/club/ClubBits';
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
        <ul className="mt-6 grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" style={{ perspective: 1400 }}>
          {list.map(({ p, l }, i) => touch
            ? <PlayerAuraCardLite key={`${tab}-${p.id}`} player={p} line={l} rank={i + 1} tone={tone} />
            : <PlayerAuraCard key={`${tab}-${p.id}`} player={p} line={l} rank={i + 1} tone={tone} index={i} />)}
        </ul>
        {!list.length ? <p className="p-3 text-sm text-text-mid">No player data for this community yet.</p> : null}
      </GlassPanel>
    </section>
  );
}

export default SquadCommunityStats;
