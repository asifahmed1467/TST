// Squad page: OVERALL / COBEG / EFOB switch with that community's club totals + per-player stats.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CountTiles, WdlBar } from '@/components/club/ClubBits';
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
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <caption className="sr-only">Players ranked by matches in {tab}</caption>
            <thead className="font-display text-xs uppercase tracking-wider text-text-mid">
              <tr><th className="p-2">#</th><th className="p-2">Player</th><th className="p-2 text-right">M</th><th className="p-2 text-right">W</th><th className="p-2 text-right">D</th><th className="p-2 text-right">L</th><th className="p-2 text-right">Win %</th></tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {list.map(({ p, l }, i) => (
                <tr key={p.id} className="border-t border-white/10">
                  <td className="p-2 text-text-mid">{i + 1}</td>
                  <td className="p-2 font-sans font-semibold"><Link to={`/player/${p.slug}`} className="underline decoration-white/30 underline-offset-4 hover:decoration-[var(--aura-1)]">{p.name}</Link></td>
                  <td className="p-2 text-right">{l.played}</td><td className="p-2 text-right">{l.wins}</td><td className="p-2 text-right">{l.draws}</td><td className="p-2 text-right">{l.losses}</td>
                  <td className="p-2 text-right text-text-hi">{winRate(l)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length ? <p className="p-3 text-sm text-text-mid">No player data for this community yet.</p> : null}
        </div>
      </GlassPanel>
    </section>
  );
}

export default SquadCommunityStats;
