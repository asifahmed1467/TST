import type { Tier } from '@/types/player';

const LABEL: Record<Tier, string> = { legend: 'Legend', elite: 'Elite', pro: 'Pro', rising: 'Rising' };

export function TierChip({ tier, className = '' }: { tier: Tier; className?: string }) {
  return (
    <span
      data-tier={tier}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[0.7rem] font-bold uppercase tracking-[0.14em] ${className}`}
      style={{
        color: 'color-mix(in srgb, var(--c) 70%, white)',
        borderColor: 'color-mix(in srgb, var(--c) 55%, transparent)',
        background: 'color-mix(in srgb, var(--c) 12%, transparent)',
        boxShadow: 'var(--glow-soft)',
      }}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--c)', boxShadow: '0 0 8px var(--c)' }} />
      {LABEL[tier]}
    </span>
  );
}

export default TierChip;
