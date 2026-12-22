// /squad — full roster (§5.1). All data via selectors; filters/sort are pure client state.
import { usePlayersVersion } from '@/store/usePlayerEditsStore';
import { AuraStage } from '@/components/club/AuraStage';
import { SquadCommunityStats } from '@/components/club/SquadCommunityStats';
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PageMeta } from '@/components/ui/PageMeta';
import { PageHeader } from '@/components/ui/PageHeader';
import { AuraButton } from '@/components/ui/AuraButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { PlayerCard2D } from '@/components/ui/PlayerCard2D';
import { club } from '@/config/club.config';
import { getAllPlayers, positionToGroup, sortPlayers, type SortKey } from '@/data/selectors';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useAuraInteraction, useIgnite, dur, easeBezier } from '@/motion';
import type { PositionGroup, Tier } from '@/types/player';

const GROUPS: { id: PositionGroup; label: string; title: string }[] = [
  { id: 'GK', label: 'GK', title: 'Goalkeepers' },
  { id: 'DEF', label: 'DEF', title: 'Defenders' },
  { id: 'MID', label: 'MID', title: 'Midfielders' },
  { id: 'FWD', label: 'FWD', title: 'Forwards' },
];
const TIERS: { id: Tier; label: string }[] = [
  { id: 'legend', label: 'Legend' },
  { id: 'elite', label: 'Elite' },
  { id: 'pro', label: 'Pro' },
  { id: 'rising', label: 'Rising' },
];
const SORTS: { id: SortKey; label: string }[] = [
  { id: 'overall', label: 'Overall' },
  { id: 'name', label: 'Name' },
  { id: 'jersey', label: 'Jersey no.' },
  { id: 'joined', label: 'Joined' },
];

const chip =
  'inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border px-4 font-mono text-xs font-semibold uppercase tracking-[0.14em] transition-[color,background,border-color,box-shadow] duration-300';
const chipOff = 'border-white/10 bg-glass text-text-mid hover:text-text-hi';
const chipOn = 'text-text-hi';

function Chip({ active, tier, onClick, children, title }: { active: boolean; tier?: Tier; onClick: () => void; children: string; title?: string }) {
  return (
    <AuraButton
      aria-pressed={active}
      title={title}
      onClick={onClick}
      data-tier={tier}
      className={`${chip} ${active ? chipOn : chipOff}`}
      style={
        active
          ? {
              borderColor: 'color-mix(in srgb, var(--c) 70%, transparent)',
              background: 'color-mix(in srgb, var(--c) 16%, transparent)',
              boxShadow: 'var(--glow-soft)',
            }
          : undefined
      }
    >
      {children}
    </AuraButton>
  );
}

export default function Squad() {
  const pv = usePlayersVersion();
  const all = useMemo(() => getAllPlayers(), [pv]); // eslint-disable-line react-hooks/exhaustive-deps
  const reduced = useReducedMotion();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<PositionGroup | null>(null);
  const [tier, setTier] = useState<Tier | null>(null);
  const [sort, setSort] = useState<SortKey>('overall');

  const headRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const sortRef = useRef<HTMLSelectElement>(null);
  useIgnite(headRef, { y: 24 });
  useAuraInteraction(searchRef, { idle: false, sound: false, surgeOnPress: false });
  useAuraInteraction(sortRef, { idle: false, sound: false, surgeOnPress: false });

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = all.filter(
      (p) =>
        (!group || positionToGroup(p.position) === group) &&
        (!tier || p.tier === tier) &&
        (!q || p.name.toLowerCase().includes(q) || (p.gamertag ?? '').toLowerCase().includes(q)),
    );
    return sortPlayers(sort, filtered);
  }, [all, query, group, tier, sort]);

  const filtering = Boolean(query || group || tier);
  const reset = () => {
    setQuery('');
    setGroup(null);
    setTier(null);
  };
  const still = shown.length > 24;
  const t = { duration: reduced ? 0 : dur.ui, ease: easeBezier.aura as unknown as number[] };

  return (
    <main id="main" className="page-shell" aria-labelledby="page-title">
      <PageMeta
        title={`Squad — the full roster | ${club.name}`}
        description={`Meet all ${all.length} players of ${club.name}. Filter by position and tier, sort by overall, name, jersey or join date.`}
        path="/squad"
      />
      <AuraStage />
      <div aria-hidden className="page-glow" />
      <div className="relative mx-auto max-w-[96rem]">
        <div ref={headRef}>
          <PageHeader
            eyebrow="The roster"
            title="Squad"
            lead="Every player who carries the aura. Pick a card to open the full profile."
          >
            <p className="mt-5 font-mono text-sm text-text-mid" aria-live="polite" role="status">
              <span className="text-lg font-bold text-text-hi tabular-nums" style={{ textShadow: 'var(--glow-text)' }}>{shown.length}</span>
              {` of ${all.length} player${all.length === 1 ? '' : 's'}`}
              {filtering ? ' match your filters' : ''}
            </p>
          </PageHeader>
        </div>

        <SquadCommunityStats />

        {/* Sticky glass controls */}
        <section
          aria-label="Filter and sort players"
          className="glass sticky top-[4.75rem] z-30 mt-8 flex flex-col gap-3 p-3 md:mt-10 md:flex-row md:flex-wrap md:items-center md:gap-4 md:p-4"
        >
          <div className="flex gap-2 md:contents">
            <label className="relative min-w-0 flex-1 md:max-w-xs">
              <span className="sr-only">Search players by name</span>
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
                placeholder="Search players"
                autoComplete="off"
                className="h-11 w-full rounded-full border border-white/10 bg-black/30 px-4 text-base text-text-hi placeholder:text-text-mid focus:border-[var(--aura-2)] focus:outline-none md:text-sm"
              />
            </label>
            <label className="flex shrink-0 items-center gap-2 md:order-last md:ml-auto">
              <span className="sr-only md:not-sr-only md:font-mono md:text-xs md:uppercase md:tracking-[0.14em] md:text-text-mid">Sort</span>
              <select
                ref={sortRef}
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="h-11 rounded-full border border-white/10 bg-black/30 px-4 text-base text-text-hi focus:border-[var(--aura-2)] focus:outline-none md:text-sm"
              >
                {SORTS.map((s) => (
                  <option key={s.id} value={s.id} className="bg-[#0c0817]">
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 snap-row md:mx-0 md:flex-wrap md:overflow-visible md:p-0">
            <div role="group" aria-label="Position group" className="flex shrink-0 gap-2">
              <Chip active={group === null} onClick={() => setGroup(null)}>All</Chip>
              {GROUPS.map((g) => (
                <Chip key={g.id} active={group === g.id} title={g.title} onClick={() => setGroup(group === g.id ? null : g.id)}>
                  {g.label}
                </Chip>
              ))}
            </div>
            <span aria-hidden className="mx-1 hidden w-px self-stretch bg-white/10 md:block" />
            <div role="group" aria-label="Tier" className="flex shrink-0 gap-2">
              {TIERS.map((x) => (
                <Chip key={x.id} tier={x.id} active={tier === x.id} onClick={() => setTier(tier === x.id ? null : x.id)}>
                  {x.label}
                </Chip>
              ))}
            </div>
          </div>
        </section>

        <section aria-label="Players" className="mt-8 md:mt-10">
          {all.length === 0 ? (
            <EmptyState title="The roster is empty" text="No players have joined yet. The first legend is still to be signed." />
          ) : shown.length === 0 ? (
            <EmptyState
              title="No players match"
              text="Nothing fits those filters. Loosen the search or clear the filters."
              action={
                <AuraButton className="btn-ghost" onClick={reset}>
                  Clear filters
                </AuraButton>
              }
            />
          ) : (
            <motion.ul layout={!still} data-testid="squad-grid" className="grid grid-cols-2 gap-2.5 sm:gap-5 md:grid-cols-3 lg:gap-6 xl:grid-cols-4 2xl:grid-cols-5">
              <AnimatePresence mode="popLayout" initial={false}>
                {shown.map((p, i) => (
                  <motion.li
                    key={p.id}
                    layout={!still}
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ ...t, layout: t }}
                    className={`min-w-0 ${still ? 'cv-auto' : ''}`}
                  >
                    <PlayerCard2D player={p} priority={i < 4} still={still} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          )}
        </section>
      </div>
    </main>
  );
}
