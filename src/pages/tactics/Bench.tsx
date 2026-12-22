// Bench list. Desktop: side panel, drag a row onto a pitch slot. Mobile: bottom sheet,
// tap a player then tap a slot (the sheet collapses after selecting so the slots are visible).
import { useId } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AuraButton } from '@/components/ui/AuraButton';
import { PlayerPhoto } from '@/components/ui/PlayerPhoto';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { dur, easeBezier } from '@/motion';
import type { Player } from '@/types/player';
import { DRAG_MIME } from './Pitch2D';

interface BenchProps {
  players: Player[];
  total: number;
  selectedSlug: string | null;
  hint: string;
  open: boolean;
  onToggle: () => void;
  onPick: (slug: string) => void;
}

export function Bench({ players, total, selectedSlug, hint, open, onToggle, onPick }: BenchProps) {
  const reduced = useReducedMotion();
  const id = useId();
  const t = { duration: reduced ? 0 : dur.ui, ease: easeBezier.aura as unknown as number[] };

  const list =
    total === 0 ? (
      <p className="px-2 py-6 text-center text-text-mid">No players on the roster yet.</p>
    ) : players.length === 0 ? (
      <p className="px-2 py-6 text-center text-text-mid">Everyone is on the pitch. Pick a player on the pitch to swap.</p>
    ) : (
      <ul className="flex flex-col gap-2" aria-label="Bench players">
        <AnimatePresence initial={false}>
          {players.map((p) => {
            const on = selectedSlug === p.slug;
            return (
              <motion.li key={p.slug} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t}>
                <AuraButton
                  aria-pressed={on}
                  draggable
                  data-testid="bench-player"
                  data-tier={p.tier}
                  onClick={() => onPick(p.slug)}
                  onDragStart={(e) => {
                    e.dataTransfer.setData(DRAG_MIME, `bench:${p.slug}`);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  className="flex min-h-14 w-full cursor-grab items-center gap-3 rounded-2xl border px-3 py-2 text-left active:cursor-grabbing"
                  style={{
                    borderColor: on ? 'var(--c)' : 'var(--glass-edge)',
                    background: on ? 'color-mix(in srgb, var(--c) 14%, transparent)' : 'var(--glass)',
                    boxShadow: on ? 'var(--glow-soft)' : 'none',
                  }}
                >
                  <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border" style={{ borderColor: 'color-mix(in srgb, var(--c) 60%, transparent)' }}>
                    <PlayerPhoto player={p} className="h-full w-full object-cover object-top" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-sm font-bold uppercase text-text-hi">{p.name}</span>
                    <span className="block font-mono text-[0.7rem] uppercase tracking-[0.14em] text-text-mid">
                      {p.position} &middot; #{p.jerseyNumber}
                    </span>
                  </span>
                  <span className="font-mono text-lg font-bold tabular-nums text-text-hi">{p.overall}</span>
                </AuraButton>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    );

  return (
    <section
      aria-labelledby={`${id}-t`}
      className="fixed inset-x-0 bottom-0 z-40 lg:static lg:z-auto"
    >
      <div className="glass !rounded-b-none border-b-0 lg:!rounded-[20px] lg:border-b" style={{ background: 'color-mix(in srgb, var(--void-2) 88%, transparent)' }}>
        <h2 id={`${id}-t`} className="m-0 !text-base">
          <AuraButton
            aria-expanded={open}
            aria-controls={`${id}-list`}
            onClick={onToggle}
            className="flex min-h-14 w-full items-center justify-between gap-3 px-5 text-left lg:pointer-events-none"
          >
            <span className="font-display text-sm font-bold uppercase tracking-wide text-text-hi">
              Bench <span className="ml-1 font-mono text-text-mid">({players.length})</span>
            </span>
            <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full border border-white/10 text-text-mid transition-transform lg:hidden" style={{ transform: open ? 'rotate(180deg)' : undefined, transitionDuration: 'var(--dur-micro)', transitionTimingFunction: 'var(--ease-aura)' }}>
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2"><path d="M6 15l6-6 6 6" /></svg>
            </span>
          </AuraButton>
        </h2>
        <p className="px-5 pb-2 text-xs text-text-mid" aria-live="polite">{hint}</p>
        <div
          id={`${id}-list`}
          className={`overflow-y-auto px-3 pb-4 lg:max-h-[60dvh] lg:!block ${open ? 'max-h-[46dvh]' : 'hidden max-h-0'}`}
        >
          {list}
        </div>
      </div>
    </section>
  );
}

export default Bench;
