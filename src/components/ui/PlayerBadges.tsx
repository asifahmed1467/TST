// Verified (0-3) and Free Agent badges. Both hide when the data is missing.
import { BadgeCheck, UserPlus } from 'lucide-react';

const VERIFIED_LABEL = ['', 'Verified', 'Verified+', 'Fully verified'];

export function VerifiedBadge({ level, compact = false, className = '' }: { level?: number; compact?: boolean; className?: string }) {
  const lv = Math.max(0, Math.min(3, Math.round(level ?? 0)));
  if (lv === 0) return null;
  const label = VERIFIED_LABEL[lv];
  if (compact) {
    return (
      <span title={`${label} (level ${lv} of 3)`} className={`inline-flex shrink-0 ${className}`} style={{ color: lv === 3 ? 'var(--legend)' : 'var(--aura-2)' }}>
        <BadgeCheck aria-hidden size={14} />
        <span className="sr-only">{label}, level {lv} of 3</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 font-mono text-[0.7rem] font-bold uppercase tracking-[0.12em] ${className}`}
      style={{
        color: lv === 3 ? 'var(--legend)' : 'var(--aura-2)',
        borderColor: 'color-mix(in srgb, currentColor 50%, transparent)',
        background: 'color-mix(in srgb, currentColor 10%, transparent)',
      }}
    >
      <BadgeCheck aria-hidden size={14} />
      {label}
      <span aria-hidden className="ml-0.5 flex gap-0.5">
        {[1, 2, 3].map((i) => (
          <span key={i} className="h-1.5 w-1.5 rounded-full" style={{ background: i <= lv ? 'currentColor' : 'color-mix(in srgb, currentColor 22%, transparent)' }} />
        ))}
      </span>
      <span className="sr-only">level {lv} of 3</span>
    </span>
  );
}

export function FreeAgentBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 font-mono text-[0.7rem] font-bold uppercase tracking-[0.12em] ${className}`}
      style={{ color: 'var(--aura-3)', borderColor: 'color-mix(in srgb, var(--aura-3) 55%, transparent)', background: 'color-mix(in srgb, var(--aura-3) 12%, transparent)' }}
    >
      <UserPlus aria-hidden size={14} />
      Free agent
    </span>
  );
}
