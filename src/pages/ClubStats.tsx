// /club — full real club statistics (COBEG snapshot). Data from src/data/clubStats.ts + players' `record`.
import { usePlayersVersion } from '@/store/usePlayerEditsStore';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CountTiles, OutcomeChip, WdlBar, pct } from '@/components/club/ClubBits';
import { EmptyState } from '@/components/ui/EmptyState';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageMeta } from '@/components/ui/PageMeta';
import { PlayerPhoto } from '@/components/ui/PlayerPhoto';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { club } from '@/config/club.config';
import {
  clubInfo, clubMatches, clubNews, clubRankings, clubRounds, groupTable, matchSeasons, recentResults,
  roundSeasons, topOpponents, transferHistory, upcomingFixtures, type SeasonLine,
} from '@/data/clubStats';
import { getAllPlayers } from '@/data/selectors';

const SOURCE = 'Source: COBEG, snapshot 16 Dec 2026';
const OURS = /scouts? of titans/i;

function Source() {
  return <p className="mt-3 font-mono text-xs text-text-mid">{SOURCE}</p>;
}

function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { v: T; l: string }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="glass inline-flex p-1">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
          className="min-h-11 rounded-[14px] px-4 font-display text-xs font-bold uppercase tracking-wider text-text-mid aria-pressed:bg-white/10 aria-pressed:text-text-hi"
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

/** Scroll wrapper so wide tables never overflow the 390px viewport. */
function TableWrap({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="glass overflow-x-auto" role="region" aria-label={label} tabIndex={0}>
      {children}
    </div>
  );
}
const th = 'px-3 py-3 text-left font-mono text-[0.7rem] font-normal uppercase tracking-[0.14em] text-text-mid whitespace-nowrap';
const td = 'px-3 py-3 font-mono text-sm tabular-nums text-text-hi whitespace-nowrap';

function Overall() {
  const [mode, setMode] = useState<'rounds' | 'matches'>('rounds');
  const r = mode === 'rounds' ? clubRounds : clubMatches;
  return (
    <Reveal as="section" aria-labelledby="overall-title">
      <SectionHeading id="overall-title" eyebrow="Overall" title="All-time record" />
      <div className="mt-6"><Segmented label="Record scope" value={mode} onChange={setMode} options={[{ v: 'rounds', l: 'Rounds' }, { v: 'matches', l: 'All matches' }]} /></div>
      <p className="mt-3 text-sm text-text-mid">{mode === 'rounds' ? 'Official league and cup rounds only.' : 'Every match in the club history, friendlies included.'}</p>
      <div className="mt-6" key={mode}>
        <CountTiles
          className="grid-cols-2 md:grid-cols-4"
          items={[
            { label: 'Played', value: r.played },
            { label: 'Won', value: r.wins, tone: 'var(--aura-2)' },
            { label: 'Drawn', value: r.draws, tone: 'var(--legend)' },
            { label: 'Lost', value: r.losses, tone: 'var(--aura-3)' },
            { label: 'Goals for', value: r.gf },
            { label: 'Goals against', value: r.ga, tone: 'var(--aura-3)' },
            { label: 'Win rate', value: Math.round(r.winRate), suffix: '%', tone: 'var(--legend)' },
            { label: 'Clean sheets', value: r.cleanSheets, tone: 'var(--aura-2)' },
          ]}
        />
      </div>
      <WdlBar w={r.wins} d={r.draws} l={r.losses} className="mt-5" />
      <p className="mt-2 font-mono text-xs text-text-mid">Win rate {pct(r.winRate)} · {r.gfPerMatch} goals per match · goal difference {r.gf - r.ga >= 0 ? '+' : ''}{r.gf - r.ga}</p>
      <Source />
    </Reveal>
  );
}

function WinChart({ rows }: { rows: SeasonLine[] }) {
  const data = [...rows].sort((a, b) => a.season - b.season);
  const W = 100, H = 44, pad = 4;
  const x = (i: number) => (data.length === 1 ? W / 2 : pad + (i * (W - pad * 2)) / (data.length - 1));
  const y = (v: number) => H - pad - (v / 100) * (H - pad * 2);
  const pts = data.map((d, i) => `${x(i)},${y(d.winRate)}`).join(' ');
  return (
    <figure className="glass mt-6 p-4">
      <figcaption className="eyebrow mb-3">Win % per season</figcaption>
      <svg viewBox={`0 0 ${W} ${H + 8}`} className="w-full" role="img" aria-label={`Win percentage by season: ${data.map((d) => `${d.season} ${d.winRate}%`).join(', ')}`}>
        {[0, 50, 100].map((g) => (
          <line key={g} x1={pad} x2={W - pad} y1={y(g)} y2={y(g)} stroke="rgba(255,255,255,0.12)" strokeWidth="0.3" strokeDasharray={g === 50 ? '1 1' : undefined} />
        ))}
        <polyline points={pts} fill="none" stroke="var(--aura-2)" strokeWidth="0.8" strokeLinejoin="round" />
        {data.map((d, i) => (
          <g key={d.season}>
            <circle cx={x(i)} cy={y(d.winRate)} r="1.3" fill="var(--aura-1)" />
            <text x={x(i)} y={y(d.winRate) - 2.4} textAnchor="middle" fontSize="3" fill="var(--text-hi)" className="font-mono">{d.winRate}</text>
            <text x={x(i)} y={H + 5} textAnchor="middle" fontSize="3" fill="var(--text-mid)" className="font-mono">{d.season}</text>
          </g>
        ))}
      </svg>
    </figure>
  );
}

function Seasons() {
  const [mode, setMode] = useState<'rounds' | 'matches'>('rounds');
  const rows = mode === 'rounds' ? roundSeasons : matchSeasons;
  return (
    <Reveal as="section" aria-labelledby="seasons-title">
      <SectionHeading id="seasons-title" eyebrow="Season by season" title="Every season" />
      <div className="mt-6"><Segmented label="Season scope" value={mode} onChange={setMode} options={[{ v: 'rounds', l: 'Rounds' }, { v: 'matches', l: 'All matches' }]} /></div>
      <div className="mt-6">
        <TableWrap label="Season table">
          <table className="w-full min-w-[34rem] border-collapse">
            <caption className="sr-only">Club record per season ({mode})</caption>
            <thead><tr>{['Season', 'P', 'W', 'D', 'L', 'GF', 'GA', 'Win %'].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.season} className="border-t border-white/10">
                  <th scope="row" className={`${td} text-left font-bold`}>{s.season}</th>
                  <td className={td}>{s.played}</td><td className={td}>{s.wins}</td><td className={td}>{s.draws}</td><td className={td}>{s.losses}</td>
                  <td className={td}>{s.gf}</td><td className={td}>{s.ga}</td>
                  <td className={`${td} min-w-[8rem]`}>
                    <span className="flex items-center gap-2">
                      <span className="stat-bar flex-1" style={{ ['--v' as string]: s.winRate / 100 }}><span /></span>
                      <span className="w-12 text-right">{s.winRate}%</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </div>
      <WinChart rows={rows} />
      <Source />
    </Reveal>
  );
}

function Rankings() {
  return (
    <Reveal as="section" aria-labelledby="rank-title">
      <SectionHeading id="rank-title" eyebrow="Rankings" title="Where we stand" />
      <ul className="mt-8 grid gap-4 sm:grid-cols-3">
        {clubRankings.map((r, i) => (
          <li key={r.label}>
            <GlassPanel className="h-full p-5" glow={i === 0} style={{ ['--c' as string]: i === 0 ? 'var(--legend)' : 'var(--aura-1)' }}>
              <p className="eyebrow">{r.label}</p>
              <p className="mt-3 font-display text-5xl font-bold text-text-hi">#{r.rank}</p>
              <p className="mt-2 font-mono text-sm text-text-mid">Rating <span className="text-text-hi">{r.rating.toFixed(2)}</span></p>
              <p className="mt-1 font-mono text-xs text-text-mid">{r.played} P · {r.wins} W · {r.draws} D · {pct(r.winRate)}</p>
              <p className="mt-1 font-mono text-xs text-text-mid">{r.gf} GF · {r.ga} GA</p>
            </GlassPanel>
          </li>
        ))}
      </ul>
      <Source />
    </Reveal>
  );
}

function Results() {
  return (
    <Reveal as="section" aria-labelledby="results-title">
      <SectionHeading id="results-title" eyebrow="Form" title="Recent results" />
      {recentResults.length === 0 ? (
        <div className="mt-8"><EmptyState title="No matches yet" text="Results will appear here after the first kickoff." /></div>
      ) : (
        <ul className="mt-8 grid gap-3 md:grid-cols-2">
          {recentResults.map((m, i) => (
            <li key={`${m.opponent}-${i}`} className="glass flex items-center gap-3 px-4 py-3">
              <OutcomeChip outcome={m.outcome} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-text-hi">vs {m.opponent}</span>
                <span className="block truncate text-xs text-text-mid">{m.competition}</span>
              </span>
              <span className="font-mono text-lg font-bold tabular-nums text-text-hi">{m.us}-{m.them}</span>
            </li>
          ))}
        </ul>
      )}
      <Source />
    </Reveal>
  );
}

function Fixtures() {
  return (
    <Reveal as="section" aria-labelledby="fix-title">
      <SectionHeading id="fix-title" eyebrow="Next up" title="Upcoming fixtures" />
      {upcomingFixtures.length === 0 ? (
        <div className="mt-8"><EmptyState title="No fixtures scheduled" text="The next matchday will be listed here." /></div>
      ) : (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {upcomingFixtures.map((f, i) => (
            <li key={`${f.date}-${i}`} className="glass flex items-center gap-4 px-4 py-4">
              <span className="grid w-14 shrink-0 place-items-center rounded-xl border border-white/15 py-2 font-mono text-sm font-bold text-text-hi">{f.date}</span>
              <span className="min-w-0">
                <span className="block truncate text-text-hi">vs {f.opponent}</span>
                <span className="block truncate text-xs text-text-mid">{f.competition} • {f.round}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Source />
    </Reveal>
  );
}

function Group() {
  return (
    <Reveal as="section" aria-labelledby="group-title">
      <SectionHeading id="group-title" eyebrow={`${groupTable.competition} • ${groupTable.group}`} title="Group table" />
      <div className="mt-8">
        <TableWrap label="Group table">
          <table className="tbl-rank w-full min-w-[34rem] border-collapse">
            <caption className="sr-only">{groupTable.competition}, {groupTable.group}</caption>
            <thead><tr>{['#', 'Team', 'P', 'W', 'D', 'L', 'GF', 'GA', 'GD', 'Pts'].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr></thead>
            <tbody>
              {groupTable.rows.map((r) => {
                const us = OURS.test(r.team);
                return (
                  <tr key={r.team} className={`border-t border-white/10 ${us ? 'bg-white/10' : ''}`} aria-current={us ? 'true' : undefined} style={us ? { boxShadow: 'inset 3px 0 0 var(--aura-1)' } : undefined}>
                    <td className={td}>{r.pos}</td>
                    <th scope="row" className={`${td} text-left ${us ? 'font-bold' : 'font-normal'}`}>{r.team}{us ? ' (us)' : ''}</th>
                    <td className={td}>{r.played}</td><td className={td}>{r.wins}</td><td className={td}>{r.draws}</td><td className={td}>{r.losses}</td>
                    <td className={td}>{r.gf}</td><td className={td}>{r.ga}</td><td className={td}>{r.gd > 0 ? `+${r.gd}` : r.gd}</td>
                    <td className={`${td} font-bold`}>{r.pts}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      </div>
      <Source />
    </Reveal>
  );
}

function Opponents() {
  return (
    <Reveal as="section" aria-labelledby="opp-title">
      <SectionHeading id="opp-title" eyebrow="Head to head" title="Top opponents" />
      <div className="mt-8">
        <TableWrap label="Top opponents">
          <table className="w-full min-w-[34rem] border-collapse">
            <caption className="sr-only">Most-played opponents</caption>
            <thead><tr>{['Opponent', 'P', 'W', 'D', 'L', 'GF', 'GA', 'Win %'].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr></thead>
            <tbody>
              {topOpponents.map((o) => (
                <tr key={o.team} className="border-t border-white/10">
                  <th scope="row" className={`${td} text-left font-normal`}>{o.team}</th>
                  <td className={td}>{o.played}</td><td className={td}>{o.wins}</td><td className={td}>{o.draws}</td><td className={td}>{o.losses}</td>
                  <td className={td}>{o.gf}</td><td className={td}>{o.ga}</td><td className={td}>{o.winRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </div>
      <Source />
    </Reveal>
  );
}

type SortKey = 'played' | 'wins' | 'winRate' | 'contribution';
const SORTS: { k: SortKey; l: string }[] = [
  { k: 'played', l: 'Games' }, { k: 'wins', l: 'Wins' }, { k: 'winRate', l: 'Win %' }, { k: 'contribution', l: 'Contribution' },
];

function SquadRecords() {
  const [key, setKey] = useState<SortKey>('played');
  const rows = useMemo(
    () => getAllPlayers().flatMap((p) => (p.record ? [{ p, r: p.record }] : [])).sort((a, b) => b.r[key] - a.r[key]),
    [key],
  );
  const missing = getAllPlayers().length - rows.length;
  return (
    <Reveal as="section" aria-labelledby="squad-title">
      <SectionHeading id="squad-title" eyebrow="Squad records" title="Player leaderboard" lead="All-time match record per player." />
      <div role="group" aria-label="Sort leaderboard by" className="mt-6 flex flex-wrap gap-2">
        {SORTS.map((s) => (
          <button key={s.k} type="button" aria-pressed={key === s.k} onClick={() => setKey(s.k)} className="glass min-h-11 px-4 font-display text-xs font-bold uppercase tracking-wider text-text-mid aria-pressed:bg-white/10 aria-pressed:text-text-hi">
            {s.l}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="mt-8"><EmptyState title="No player records yet" text="Individual match records will show up once players are added." /></div>
      ) : (
        <ol className="mt-6 grid gap-3">
          {rows.map(({ p, r }, i) => (
            <li key={p.slug}>
              <Link to={`/player/${p.slug}`} className="glass flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-4">
                <span className="w-6 text-center font-mono text-sm text-text-mid">{i + 1}</span>
                <span className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-white/20">
                  <PlayerPhoto player={p} className="h-full w-full object-cover object-top" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-sm font-bold uppercase text-text-hi">{p.name}</span>
                  <WdlBar w={r.wins} d={r.draws} l={r.losses} className="mt-1.5 !h-1.5" />
                  <span className="mt-1 block font-mono text-[0.7rem] text-text-mid">{r.wins}W {r.draws}D {r.losses}L</span>
                </span>
                <span className="grid grid-cols-2 gap-x-4 text-right font-mono text-xs tabular-nums sm:grid-cols-4">
                  <Stat l="GP" v={r.played} on={key === 'played'} />
                  <Stat l="W" v={r.wins} on={key === 'wins'} />
                  <Stat l="Win%" v={r.winRate} on={key === 'winRate'} />
                  <Stat l="Contr." v={`${r.contribution}%`} on={key === 'contribution'} />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      {missing > 0 ? <p className="mt-3 text-xs text-text-mid">{missing} player{missing > 1 ? 's' : ''} without a recorded match history.</p> : null}
      <Source />
    </Reveal>
  );
}

function Stat({ l, v, on }: { l: string; v: string | number; on: boolean }) {
  return (
    <span className={`flex-col ${on ? 'flex' : 'hidden sm:flex'}`}>
      <span className={on ? 'font-bold text-text-hi' : 'text-text-hi'}>{v}</span>
      <span className="text-[0.6rem] uppercase tracking-wider text-text-mid">{l}</span>
    </span>
  );
}

const fmtDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const normName = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

type TransferFilter = 'all' | 'transfer' | 'unregister';
const T_FILTERS: { k: TransferFilter; l: string }[] = [{ k: 'all', l: 'All' }, { k: 'transfer', l: 'Joined' }, { k: 'unregister', l: 'Left' }];

function Transfers() {
  const [filter, setFilter] = useState<TransferFilter>('all');
  const [showAll, setShowAll] = useState(false);
  const pv = usePlayersVersion();
  const slugs = useMemo(() => new Map(getAllPlayers().map((p) => [normName(p.name), p.slug])), [pv]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => transferHistory.filter((t) => filter === 'all' || t.type === filter), [filter]);
  const shown = showAll ? rows : rows.slice(0, 12);
  return (
    <Reveal as="section" aria-labelledby="transfers-title">
      <SectionHeading id="transfers-title" eyebrow="Transfers" title="Joined and left" lead={`${transferHistory.length} registrations and departures on record.`} />
      <div role="group" aria-label="Filter transfers" className="mt-6 flex flex-wrap gap-2">
        {T_FILTERS.map((f) => (
          <button key={f.k} type="button" aria-pressed={filter === f.k} onClick={() => { setFilter(f.k); setShowAll(false); }} className="glass min-h-11 px-4 font-display text-xs font-bold uppercase tracking-wider text-text-mid aria-pressed:bg-white/10 aria-pressed:text-text-hi">
            {f.l}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="mt-8"><EmptyState title="No transfers yet" text="Signings and departures will be listed here." /></div>
      ) : (
        <ol className="mt-6 grid gap-3">
          {shown.map((t, i) => {
            const joined = t.type === 'transfer';
            const slug = slugs.get(normName(t.player));
            const name = slug ? <Link to={`/player/${slug}`} className="underline decoration-white/30 underline-offset-4 hover:decoration-current">{t.player}</Link> : t.player;
            return (
              <li key={`${t.date}-${t.player}-${t.team}-${i}`} className="glass flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-4">
                <span className="w-16 shrink-0 font-mono text-[0.7rem] leading-tight text-text-mid sm:w-24 sm:text-xs">{fmtDate(t.date)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-sm font-bold uppercase text-text-hi">{name}</span>
                  <span className="block truncate text-xs text-text-mid">
                    {t.team} #{t.number}{t.from ? ` · from ${t.from}` : ''}
                  </span>
                </span>
                <span className="shrink-0 rounded-full border px-3 py-1 font-mono text-[0.65rem] font-bold uppercase tracking-wider" style={{ color: joined ? 'var(--aura-2)' : 'var(--aura-3)', borderColor: 'currentColor' }}>
                  {joined ? 'Joined' : 'Left'}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {rows.length > 12 ? (
        <button type="button" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll} className="glass mt-4 min-h-11 px-5 font-display text-xs font-bold uppercase tracking-wider text-text-hi">
          {showAll ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      ) : null}
      <Source />
    </Reveal>
  );
}

function News() {
  return (
    <Reveal as="section" aria-labelledby="news-title">
      <SectionHeading id="news-title" eyebrow="Club news" title="Career milestones" />
      {clubNews.length === 0 ? (
        <div className="mt-8"><EmptyState title="No news yet" text="Milestones will appear here as players reach them." /></div>
      ) : (
        <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {clubNews.map((n) => (
            <li key={`${n.date}-${n.title}`}>
              <GlassPanel className="h-full p-5">
                <time dateTime={n.date} className="eyebrow">{fmtDate(n.date)}</time>
                <h3 className="mt-3 font-display text-base font-bold uppercase leading-snug text-text-hi">{n.title}</h3>
                <p className="mt-2 text-sm text-text-mid">{n.summary}</p>
              </GlassPanel>
            </li>
          ))}
        </ul>
      )}
      <Source />
    </Reveal>
  );
}

export default function ClubStats() {
  const facts: [string, string][] = [
    ['Location', clubInfo.location], ['Captain', clubInfo.captain], ['Vice-captain', clubInfo.viceCaptain],
    ['President', clubInfo.president], ['Division', clubInfo.division], ['Premium until', clubInfo.premiumUntil],
  ];
  return (
    <main id="main" className="relative min-h-[100dvh] overflow-x-clip px-5 pb-24 pt-28 md:px-10 md:pt-36">
      <PageMeta
        title={`Club stats | ${club.name}`}
        description={`Full all-time and season-by-season record of ${club.name}: rounds, matches, rankings, fixtures and player records.`}
        path="/club"
      />
      <div className="mx-auto flex max-w-6xl flex-col gap-16 md:gap-24">
        <div>
          <PageHeader eyebrow="Club stats" title="The record" lead={clubInfo.motto} />
          <GlassPanel className="mt-8 p-5 md:p-7">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-3">
              {facts.map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-xs uppercase tracking-[0.16em] text-text-mid">{k}</dt>
                  <dd className="m-0 mt-1 break-words text-text-hi">{v}</dd>
                </div>
              ))}
            </dl>
          </GlassPanel>
        </div>
        <Overall />
        <Seasons />
        <Rankings />
        <Results />
        <Fixtures />
        <Group />
        <Opponents />
        <SquadRecords />
        <Transfers />
        <News />
      </div>
    </main>
  );
}
