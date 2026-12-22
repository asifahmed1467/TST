// Squad page: OVERALL / COBEG / EFOB switch with that community's club totals + per-player stats.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CountTiles, WdlBar } from '@/components/club/ClubBits';
import { PlayerPhoto } from '@/components/ui/PlayerPhoto';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { cobegClub, efobClub, getPlayerCommunity, overallClub, winRate, type Line } from '@/data/community';

type Tab = 'overall' | 'cobeg' | 'efob';
const TABS: { id: Tab; label: string; tone: string }[] = [
  { id: 'overall', label: 'Overall', tone: 'var(--legend)' },
  { id: 'cobeg', label: 'COBEG', tone: 'var(--aura-1)' },
  { id: 'efob', label: 'eFOB', tone: 'var(--aura-2)' },
];
const CLUB: Record<Tab, Line> = { overall: overallClub, cobeg: cobegClub, efob: efobClub };

export function SquadCommunityStats() {
  const [tab, setTab] = useState<Tab>('overall');
  const rows = useMemo(() => getPlayerCommunity(), []);
  const list = useMemo(
    () => rows.map((r) => ({ p: r.player, l: tab === 'overall' ? r.total : tab === 'cobeg' ? r.cobeg : r.efob }))
      .filter((x): x is { p: typeof x.p; l: Line } => !!x.l && x.l.played > 0)
      .sort((a, b) => b.l.played - a.l.played),
    [rows, tab],
  );
  const club = CLUB[tab];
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
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {list.map(({ p, l }, i) => {
            const rate = winRate(l);
            return (
              <li key={p.id}>
                <Link to={`/player/${p.slug}`} aria-label={`${p.name} — ${l.played} matches, ${rate}% win rate`}
                  className="group relative block overflow-hidden rounded-2xl border border-white/10 bg-void-2/70 transition-transform duration-300 hover:-translate-y-1.5 focus-visible:-translate-y-1.5"
                  style={{ ['--c' as string]: tone }}>
                  <div className="relative aspect-[4/5] overflow-hidden bg-gradient-to-b from-white/5 to-transparent">
                    <PlayerPhoto player={p} className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105" />
                    <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-void via-void/20 to-transparent" />
                    <span className="absolute left-2 top-2 rounded-md bg-black/60 px-2 py-0.5 font-mono text-xs font-bold text-text-hi backdrop-blur">#{i + 1}</span>
                    <span className="absolute right-2 top-2 rounded-md px-2 py-0.5 font-mono text-xs font-bold text-void" style={{ background: tone }}>{rate}%</span>
                    <div className="absolute inset-x-0 bottom-0 p-3">
                      <p className="truncate font-display text-sm font-bold leading-tight text-text-hi">{p.name}</p>
                      <p className="mt-0.5 font-mono text-[11px] uppercase tracking-wider text-text-mid">{p.position} · #{p.jerseyNumber}</p>
                    </div>
                  </div>
                  <div className="p-3">
                    <dl className="grid grid-cols-4 gap-1 text-center font-mono tabular-nums">
                      {([['M', l.played, 'var(--text-hi)'], ['W', l.wins, 'var(--aura-2)'], ['D', l.draws, 'var(--legend)'], ['L', l.losses, 'var(--aura-3)']] as const).map(([k, v, c]) => (
                        <div key={k}><dt className="text-[10px] text-text-mid">{k}</dt><dd className="text-base font-bold" style={{ color: c }}>{v}</dd></div>
                      ))}
                    </dl>
                    <WdlBar w={l.wins} d={l.draws} l={l.losses} className="mt-2.5 !h-1.5" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
        {!list.length ? <p className="p-3 text-sm text-text-mid">No player data for this community yet.</p> : null}
      </GlassPanel>
    </section>
  );
}

export default SquadCommunityStats;
