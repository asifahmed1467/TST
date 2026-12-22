// Small shared pieces for /club and the Home teaser: W/D/L chip + proportion bar + count tiles.
import { useRef } from 'react';
import { Counter } from '@/components/ui/Counter';
import { useStatsCountUp } from '@/motion';

export type Outcome = 'win' | 'draw' | 'loss';
const OUT: Record<Outcome, { l: string; c: string }> = {
  win: { l: 'W', c: 'var(--aura-2)' },
  draw: { l: 'D', c: 'var(--legend)' },
  loss: { l: 'L', c: 'var(--aura-3)' },
};

export function OutcomeChip({ outcome }: { outcome: Outcome }) {
  const o = OUT[outcome];
  return (
    <span
      className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-lg font-mono text-sm font-bold text-void"
      style={{ background: o.c }}
      aria-label={outcome === 'win' ? 'Win' : outcome === 'draw' ? 'Draw' : 'Loss'}
    >
      {o.l}
    </span>
  );
}

/** Stacked W/D/L proportion bar with a text alternative. */
export function WdlBar({ w, d, l, className = '' }: { w: number; d: number; l: number; className?: string }) {
  const t = Math.max(1, w + d + l);
  return (
    <div className={`flex h-2.5 w-full overflow-hidden rounded-full bg-white/10 ${className}`} role="img" aria-label={`${w} wins, ${d} draws, ${l} losses`}>
      <span style={{ width: `${(w / t) * 100}%`, background: OUT.win.c }} />
      <span style={{ width: `${(d / t) * 100}%`, background: OUT.draw.c }} />
      <span style={{ width: `${(l / t) * 100}%`, background: OUT.loss.c }} />
    </div>
  );
}

export interface CountItem { label: string; value: number; suffix?: string; tone?: string }

/** Grid of glass count-up tiles. Remount (change `key`) to replay the count-up. */
export function CountTiles({ items, className = 'grid-cols-2 sm:grid-cols-4' }: { items: CountItem[]; className?: string }) {
  const root = useRef<HTMLDListElement>(null);
  useStatsCountUp(root);
  return (
    <dl ref={root} className={`grid gap-3 ${className}`}>
      {items.map((t) => (
        <div key={t.label} className="glass relative flex flex-col overflow-hidden px-4 py-5" style={{ ['--c' as string]: t.tone ?? 'var(--aura-1)' }}>
          <dt className="order-2 mt-1 text-xs uppercase tracking-[0.16em] text-text-mid">{t.label}</dt>
          <dd className="order-1 m-0">
            <Counter value={t.value} suffix={t.suffix} className="[&>span:first-child]:!text-3xl md:[&>span:first-child]:!text-4xl" />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export const pct = (n: number) => `${n.toFixed(1)}%`;
