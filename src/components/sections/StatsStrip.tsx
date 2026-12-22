// Stats Strip (§4.5): 4 glass tiles, count-up via [data-count], shimmering gradient line on top.
import { useRef } from 'react';
import { Counter } from '@/components/ui/Counter';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { club } from '@/config/club.config';
import { getAllPlayers } from '@/data/selectors';
import { useShimmer, useStatsCountUp } from '@/motion';

function StatTile({ value, label, tone }: { value: number; label: string; tone: string }) {
  const line = useRef<HTMLSpanElement>(null);
  useShimmer(line);
  return (
    <GlassPanel as="div" className="relative flex flex-col overflow-hidden p-5 md:p-7" style={{ ['--c' as string]: tone }}>
      <span ref={line} aria-hidden className="absolute inset-x-0 top-0 block h-[2px] bg-plasma" style={{ boxShadow: '0 0 14px color-mix(in srgb, var(--aura-2) 60%, transparent)' }} />
      <dt className="order-2 text-xs uppercase tracking-[0.18em] text-text-mid md:text-sm">{label}</dt>
      <dd className="order-1 m-0">
        <Counter value={value} pad={2} />
      </dd>
    </GlassPanel>
  );
}

export function StatsStrip() {
  const root = useRef<HTMLElement>(null);
  const members = getAllPlayers().length;
  useStatsCountUp(root);

  const tiles = [
    { label: 'Matches played', value: club.stats.matches, tone: 'var(--aura-1)' },
    { label: 'Wins', value: club.stats.wins, tone: 'var(--aura-2)' },
    { label: 'Goals scored', value: club.stats.goals, tone: 'var(--aura-3)' },
    { label: 'Members', value: members, tone: 'var(--legend)' },
  ];

  return (
    <section ref={root} id="stats" aria-labelledby="stats-title" className="relative px-5 py-16 md:px-10 md:py-24">
      <h2 id="stats-title" className="sr-only">Club statistics</h2>
      <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
        {tiles.map((t) => (
          <StatTile key={t.label} {...t} />
        ))}
      </dl>
    </section>
  );
}

export default StatsStrip;
