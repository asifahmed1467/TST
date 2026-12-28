// /player/:slug (§5.2). Everything from selectors; unknown slug -> themed NotFound.
import { RecordTabs } from '@/friendly/ProfileTabs';
import { playerBio } from '@/data/bios';
import { getCommunityFor, winRate, type Line } from '@/data/community';
import { Suspense, lazy, useRef, useState, type ReactNode } from 'react';
import { Check, Copy, Facebook } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PageMeta } from '@/components/ui/PageMeta';
import { PlayerCard2D } from '@/components/ui/PlayerCard2D';
import { FreeAgentBadge, VerifiedBadge } from '@/components/ui/PlayerBadges';
import { PlayerPhoto, resolvePhoto } from '@/components/ui/PlayerPhoto';
import { RadarChart } from '@/components/ui/RadarChart';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { TierChip } from '@/components/ui/TierChip';
import { Counter } from '@/components/ui/Counter';
import { YouTubeFacade } from '@/components/ui/YouTubeFacade';
import { countryFlag, countryName } from '@/components/ui/countryFlag';
import { club } from '@/config/club.config';
import { useSubmitted } from '@/store/useSubmittedStore';
import { getPlayerBySlug, getPrevNext } from '@/data/selectors';
import { fx, stagger, useBreathe, useDrift, useIgnite, useOrbit, useParallax, useStatsCountUp } from '@/motion';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import type { Player } from '@/types/player';
import { NotFoundView } from './NotFound';

const PlayerAuraScene = lazy(() => import('@/three/scenes/PlayerAuraScene'));

const FOOT = { Left: 'Left foot', Right: 'Right foot', Both: 'Both feet' } as const;
const fmtDate = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
};

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-white/10 py-3 last:border-b-0 sm:[&:nth-last-child(2)]:border-b-0">
      <dt className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-text-mid">{label}</dt>
      <dd className="m-0 text-base font-medium text-text-hi">{children}</dd>
    </div>
  );
}

const EMBERS = [
  { left: '-6%', top: '70%' }, { left: '103%', top: '55%' }, { left: '-3%', top: '30%' },
  { left: '101%', top: '82%' }, { left: '8%', top: '104%' }, { left: '88%', top: '-3%' },
];

/** Tier-coloured aura AROUND the photo. The photo itself is never filtered, tinted, masked or overlaid. */
function AuraFrame({ player }: { player: Player }) {
  const ring = useRef<HTMLSpanElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const embers = useRef<HTMLSpanElement[]>([]);
  useOrbit(ring, { period: fx.orbit.slow });
  useBreathe(glow);
  useDrift(embers, { rise: 70, sway: 18, opacity: 0.9 });
  const cutout = Boolean(player.photoCutout && player.photo);
  return (
    <div className="pfx">
      <div ref={glow} aria-hidden className="pfx__glow" />
      <div aria-hidden className="pfx__scan" />
      <span aria-hidden className="pfx__ghost-num">{player.jerseyNumber}</span>
      {player.gamertag ? <span aria-hidden className="pfx__ghost-tag">{player.gamertag}</span> : null}
      {EMBERS.map((e, i) => (
        <span key={i} aria-hidden ref={(el) => { if (el) embers.current[i] = el; }} className="pfx__ember" style={{ left: e.left, top: e.top }} />
      ))}
      <div className="pfx__frame">
        <span aria-hidden className="pfx__ring"><span ref={ring} /></span>
        <div className="pfx__photo">
          <PlayerPhoto
            player={player}
            priority
            className={cutout ? 'object-contain object-bottom' : 'object-cover object-top'}
          />
        </div>
        <i aria-hidden className="pfx__hud pfx__hud--tl" />
        <i aria-hidden className="pfx__hud pfx__hud--tr" />
        <i aria-hidden className="pfx__hud pfx__hud--bl" />
        <i aria-hidden className="pfx__hud pfx__hud--br" />
        <div className="pfx__ovr" aria-hidden>
          <span className="font-mono text-3xl font-bold leading-none text-text-hi" style={{ textShadow: 'var(--glow-text)' }}>{player.overall}</span>
          <span className="mt-1 font-mono text-[0.65rem] font-bold uppercase tracking-widest" style={{ color: 'color-mix(in srgb, var(--c) 70%, white)' }}>{player.position}</span>
        </div>
      </div>
    </div>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const t = document.createElement('textarea');
      t.value = value;
      document.body.appendChild(t);
      t.select();
      try { document.execCommand('copy'); } catch { /* ignore */ }
      t.remove();
    }
    setDone(true);
    window.setTimeout(() => setDone(false), 1800);
  };
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${label}`}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-glass px-3 font-mono text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-text-mid hover:text-text-hi"
    >
      {done ? <Check aria-hidden size={14} /> : <Copy aria-hidden size={14} />}
      <span aria-live="polite">{done ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

function ProfileHero({ player }: { player: Player }) {
  const ref = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const photoWrap = useRef<HTMLDivElement>(null);
  useIgnite(body, { y: 32 });
  useIgnite(photoWrap, { y: 40, delay: stagger.cards });

  const nameRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  useParallax(nameRef, { trigger: ref, distance: 160 });
  useParallax(photoRef, { trigger: ref, distance: 70 });
  const fb = player.socials?.facebook;

  return (
    <section ref={ref} data-tier={player.tier} aria-labelledby="page-title" className="relative isolate overflow-hidden px-5 pb-12 pt-24 md:px-10 md:pb-20 md:pt-32">
      <div aria-hidden className="page-glow" />
      {/* giant outlined name, parallax */}
      <div
        ref={nameRef}
        aria-hidden
        style={{ WebkitTextStroke: '1.5px color-mix(in srgb, var(--c) 45%, transparent)' }}
        className="pointer-events-none absolute inset-x-0 top-[12%] -z-10 select-none text-center font-display font-black uppercase leading-[0.85] text-transparent md:top-[8%]"
      >
        <span className="block break-words px-2" style={{ fontSize: 'clamp(4.5rem, 21vw, 21rem)' }}>{player.name}</span>
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
        <div ref={photoRef} className="order-1 mx-auto w-full max-w-[19rem] px-3 sm:max-w-sm md:max-w-md lg:order-2 lg:max-w-[32rem]">
          <div ref={photoWrap}>
            <AuraFrame player={player} />
          </div>
        </div>

        <div ref={body} className="order-2 flex flex-col items-start gap-5 lg:order-1">
          <nav aria-label="Breadcrumb" className="font-mono text-xs uppercase tracking-[0.18em] text-text-mid">
            <Link to="/squad" className="inline-flex min-h-11 items-center hover:text-text-hi">&larr; Squad</Link>
          </nav>
          <p className="eyebrow">{player.role ?? player.position}</p>
          <h1 id="page-title" className="page-h1 !text-[clamp(2rem,7.5vw,5rem)] text-text-hi" style={{ textShadow: 'var(--glow-text)' }}>
            {player.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2.5">
            <TierChip tier={player.tier} />
            <VerifiedBadge level={player.verified} />
            {player.freeAgent ? <FreeAgentBadge /> : null}
          </div>
          <p className="font-mono text-sm uppercase tracking-[0.16em] text-text-mid">
            {player.position} &middot; #{player.jerseyNumber}
            {player.gamertag ? <> &middot; <span className="text-text-hi">{player.gamertag}</span></> : null}
          </p>
          <p className="flex items-baseline gap-3">
            <span className="font-mono text-6xl font-bold tabular-nums text-text-hi md:text-7xl" style={{ textShadow: 'var(--glow-text)' }}>
              {player.overall}
            </span>
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-text-mid">Overall</span>
          </p>
          {player.quote ? (
            <blockquote className="max-w-md border-l-2 pl-4 text-lg italic text-text-hi md:text-xl" style={{ borderColor: 'var(--c)' }}>
              &ldquo;{player.quote}&rdquo;
            </blockquote>
          ) : null}
          {fb ? (
            <a href={fb} target="_blank" rel="noopener noreferrer" className="btn-ghost hidden md:inline-flex">
              <Facebook aria-hidden size={16} /> Facebook
              <span className="sr-only"> (opens in new tab)</span>
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}

const STAT_LABEL: Record<keyof Player['stats'], string> = {
  pace: 'Pace', shooting: 'Shooting', passing: 'Passing', dribbling: 'Dribbling', defending: 'Defending', physical: 'Physical',
};

function StatBars({ stats }: { stats: Player['stats'] }) {
  const { ref, inView } = useInViewOnce<HTMLUListElement>();
  return (
    <ul ref={ref} data-on={inView} className="stat-bars mt-6 grid gap-3.5">
      {(Object.keys(STAT_LABEL) as (keyof Player['stats'])[]).map((k) => (
        <li key={k} className="grid grid-cols-[5.5rem_1fr_2.25rem] items-center gap-3">
          <span className="font-mono text-[0.7rem] uppercase tracking-[0.14em] text-text-mid">{STAT_LABEL[k]}</span>
          <span className="stat-bar" style={{ ['--v' as string]: stats[k] / 100 }}><span /></span>
          <span className="text-right font-mono text-sm font-bold tabular-nums text-text-hi">{stats[k]}</span>
        </li>
      ))}
    </ul>
  );
}

function CommunityRecord({ player }: { player: Player }) {
  const { cobeg, efob } = getCommunityFor(player);
  const sub = useSubmitted();
  const mine = sub.bySlug[player.slug];
  const mineAll = sub.matches.filter((m) => m.slug === player.slug);
  if (!cobeg && !efob && !mineAll.length) return null;
  const col = (label: string, tone: string, l: Line | null) => (
    <div className="glass px-5 py-5" style={{ boxShadow: `0 0 40px -22px ${tone}` }}>
      <p className="font-mono text-xs uppercase tracking-[0.18em]" style={{ color: tone }}>{label}</p>
      {l ? (
        <>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-text-hi">{l.played} <span className="text-sm text-text-mid">matches</span></p>
          <p className="mt-1 font-mono text-sm text-text-mid">{l.wins}W · {l.draws}D · {l.losses}L · {winRate(l)}% win rate</p>
        </>
      ) : <p className="mt-2 text-sm text-text-mid">No data found for this player.</p>}
    </div>
  );
  const total = { played: (cobeg?.played ?? 0) + (efob?.played ?? 0), wins: (cobeg?.wins ?? 0) + (efob?.wins ?? 0), draws: (cobeg?.draws ?? 0) + (efob?.draws ?? 0), losses: (cobeg?.losses ?? 0) + (efob?.losses ?? 0), gf: 0, ga: 0 };
  const overall = mine ? { ...total, played: total.played + mine.played, wins: total.wins + mine.wins, draws: total.draws + mine.draws, losses: total.losses + mine.losses } : total;
  const goals = mineAll.reduce((a, m) => a + (m.goals ?? 0), 0), assists = mineAll.reduce((a, m) => a + (m.assists ?? 0), 0);
  return (
    <Reveal as="section" aria-labelledby="community-title">
      <SectionHeading id="community-title" eyebrow="By community" title="COBEG · eFOB · Overall" />
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {col('COBEG', 'var(--aura-1)', cobeg)}
        {col('eFOB', 'var(--aura-2)', efob)}
        {col('Overall', 'var(--legend)', overall)}
      </div>
      {mineAll.length ? (
        <p className="mt-3 font-mono text-xs text-text-mid">
          Includes {mine?.played ?? 0} match{(mine?.played ?? 0) === 1 ? '' : 'es'} added from screenshots ({mineAll.length} submitted{goals || assists ? `, ${goals} goals, ${assists} assists` : ''}).
        </p>
      ) : null}
      <Link to="/submit-stats" className="mt-3 inline-flex min-h-11 items-center font-display text-xs font-bold uppercase tracking-wider text-text-hi underline decoration-aura-1 underline-offset-4">Add a match screenshot</Link>
    </Reveal>
  );
}

function MatchRecord({ player }: { player: Player }) {
  const root = useRef<HTMLDivElement>(null);
  useStatsCountUp(root);
  const r = player.record;
  if (!r) return null;
  const tiles = [
    { label: 'Played', value: r.played, c: 'var(--aura-1)' },
    { label: 'Won', value: r.wins, c: 'var(--aura-2)' },
    { label: 'Drawn', value: r.draws, c: 'var(--legend)' },
    { label: 'Lost', value: r.losses, c: 'var(--aura-3)' },
  ];
  const t = Math.max(1, r.wins + r.draws + r.losses);
  const R = 42, C = 2 * Math.PI * R;
  return (
    <Reveal as="section" aria-labelledby="record-title">
      <SectionHeading id="record-title" eyebrow="All-time" title="Match record" />
      <div ref={root} className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((x) => (
          <div key={x.label} className="glass flex flex-col px-4 py-5" style={{ ['--c' as string]: x.c }}>
            <Counter value={x.value} label={x.label} className="[&>span:first-child]:!text-4xl" />
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-[auto_1fr]">
        <div className="glass flex items-center gap-5 px-5 py-5">
          <svg viewBox="0 0 100 100" className="h-24 w-24 shrink-0 -rotate-90" role="img" aria-label={`Win rate ${r.winRate} percent`}>
            <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="9" />
            <circle cx="50" cy="50" r={R} fill="none" stroke="var(--aura-2)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(Math.min(100, r.winRate) / 100) * C} ${C}`} />
          </svg>
          <div>
            <p className="font-mono text-3xl font-bold tabular-nums text-text-hi">{r.winRate}%</p>
            <p className="text-xs uppercase tracking-[0.16em] text-text-mid">Win rate</p>
            <p className="mt-2 font-mono text-sm text-text-hi">{r.contribution}% <span className="text-text-mid">of club goals</span></p>
          </div>
        </div>
        <div className="glass flex flex-col justify-center gap-3 px-5 py-5">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/10" role="img" aria-label={`${r.wins} wins, ${r.draws} draws, ${r.losses} losses`}>
            <span style={{ width: `${(r.wins / t) * 100}%`, background: 'var(--aura-2)' }} />
            <span style={{ width: `${(r.draws / t) * 100}%`, background: 'var(--legend)' }} />
            <span style={{ width: `${(r.losses / t) * 100}%`, background: 'var(--aura-3)' }} />
          </div>
          <p className="font-mono text-xs text-text-mid">{r.wins}W · {r.draws}D · {r.losses}L</p>
        </div>
      </div>
      <p className="mt-3 font-mono text-xs text-text-mid">Source: COBEG, updated twice a day</p>
    </Reveal>
  );
}

export default function PlayerProfile() {
  const { slug = '' } = useParams();
  const player = getPlayerBySlug(slug);
  if (!player) return <NotFoundView kind="player" />;

  const { prev, next } = getPrevNext(player.slug);
  const cm = getCommunityFor(player);
  const total = {
    played: (cm.cobeg?.played ?? 0) + (cm.efob?.played ?? 0), wins: (cm.cobeg?.wins ?? 0) + (cm.efob?.wins ?? 0),
    draws: (cm.cobeg?.draws ?? 0) + (cm.efob?.draws ?? 0), losses: (cm.cobeg?.losses ?? 0) + (cm.efob?.losses ?? 0), gf: 0, ga: 0,
  };
  const flag = countryFlag(player.country);
  const highlights = player.highlights ?? [];
  type FactItem = { label: string; value: ReactNode };
  const facts: (FactItem | null)[] = [
    { label: 'Position', value: player.position },
    { label: 'Jersey', value: `#${player.jerseyNumber}` },
    player.country ? { label: 'Nationality', value: <><span aria-hidden>{flag} </span>{countryName(player.country)}</> } : null,
    player.preferredFoot ? { label: 'Preferred foot', value: FOOT[player.preferredFoot] } : null,
    player.playStyle ? { label: 'Play style', value: player.playStyle } : null,
    player.joined ? { label: 'Joined', value: <time dateTime={player.joined}>{fmtDate(player.joined)}</time> } : null,
    player.gamertag ? { label: 'In-game ID', value: <span className="font-mono">{player.gamertag}</span> } : null,
    player.uid ? { label: 'Game ID', value: <span className="flex flex-wrap items-center gap-2"><span className="break-all font-mono">{player.uid}</span><CopyButton value={player.uid} label="Game ID" /></span> } : null,
    player.device ? { label: 'Device', value: player.device } : null,
    player.signatureSkill ? { label: 'Signature skill', value: player.signatureSkill } : null,
  ];

  return (
    <main id="main" data-tier={player.tier} className="relative min-h-[100dvh] overflow-x-clip">
      <PageMeta
        title={`${player.name} — ${player.position} | ${club.name}`}
        description={`${player.name}, ${player.position} #${player.jerseyNumber} (${player.overall} overall, ${player.tier} tier) at ${club.name}.${player.quote ? ` "${player.quote}"` : ''}`}
        path={`/player/${player.slug}`}
        image={player.photo ? resolvePhoto(player.photo) : '/og.jpg'}
      />
      <Suspense fallback={null}><PlayerAuraScene seed={{ slug: player.slug, tier: player.tier, matches: total.played, winRate: winRate(total), overall: player.overall }} /></Suspense>
      <ProfileHero player={player} />

      <div className="mx-auto flex max-w-7xl flex-col gap-16 px-5 pb-20 md:gap-24 md:px-10 md:pb-28">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
          <Reveal as="section" aria-labelledby="info-title">
            <SectionHeading id="info-title" eyebrow="Player file" title="Profile" />
            <dl className="glass mt-8 grid px-5 py-2 sm:grid-cols-2 sm:gap-x-8 md:px-7">
              {facts.filter((f): f is FactItem => f !== null).map((f) => (
                <Fact key={f.label} label={f.label}>{f.value}</Fact>
              ))}
            </dl>
          </Reveal>
          <Reveal as="section" aria-labelledby="radar-title" delay={stagger.cards}>
            <SectionHeading id="radar-title" eyebrow="Attributes" title="Stats" />
            <div className="mx-auto mt-6 w-full max-w-md">
              <RadarChart stats={player.stats} tier={player.tier} label={player.name} />
            </div>
            <StatBars stats={player.stats} />
          </Reveal>
        </div>

        <RecordTabs player={player}><CommunityRecord player={player} /><MatchRecord player={player} /></RecordTabs>

        <Reveal as="section" aria-labelledby="bio-title">
          <SectionHeading id="bio-title" eyebrow="The story" title="Bio" />
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-text-mid">{playerBio(player).text}</p>
        </Reveal>

        {highlights.length > 0 ? (
          <Reveal as="section" aria-labelledby="hl-title">
            <SectionHeading id="hl-title" eyebrow="On the pitch" title="Highlights" />
            <ul className="mt-8 grid gap-6 md:grid-cols-2">
              {highlights.map((u, i) => (
                <li key={u}>
                  <YouTubeFacade url={u} title={`${player.name} highlight ${i + 1}`} />
                </li>
              ))}
            </ul>
          </Reveal>
        ) : null}

        {(prev || next) && (
          <Reveal as="nav" aria-label="More players">
            <p className="eyebrow">Keep exploring</p>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-6 md:mx-auto md:max-w-xl">
              {prev ? (
                <div>
                  <p className="mb-2 font-mono text-xs uppercase tracking-[0.18em] text-text-mid">&larr; Previous</p>
                  <PlayerCard2D player={prev} still />
                </div>
              ) : <span />}
              {next ? (
                <div>
                  <p className="mb-2 text-right font-mono text-xs uppercase tracking-[0.18em] text-text-mid">Next &rarr;</p>
                  <PlayerCard2D player={next} still />
                </div>
              ) : null}
            </div>
          </Reveal>
        )}
      </div>

      <div className="sticky bottom-0 z-40 flex gap-2 border-t border-white/10 bg-void-2 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        {player.socials?.facebook ? (
          <a href={player.socials.facebook} target="_blank" rel="noopener noreferrer" className="btn-ghost flex-1">
            <Facebook aria-hidden size={16} /> Facebook
            <span className="sr-only"> (opens in new tab)</span>
          </a>
        ) : null}
        <Link to="/join" className="btn-primary flex-1">Join {club.shortName}</Link>
      </div>
    </main>
  );
}
