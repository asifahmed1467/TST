// Pure lineup operations for the tactics board (auto-fill, assign/swap, clear).
import { positionToGroup } from '@/data/selectors';
import type { Formation } from '@/types/formation';
import type { Player } from '@/types/player';

/**
 * Fill every slot. Pass 1: exact position. Pass 2: same position group. Pass 3: anyone left
 * (never a GK outfield, never an outfielder in goal). `pool` order = priority.
 */
export function autoFill(formation: Formation, pool: Player[]): (string | null)[] {
  const out: (string | null)[] = formation.slots.map(() => null);
  const used = new Set<string>();
  const take = (i: number, pred: (p: Player) => boolean) => {
    if (out[i]) return;
    const p = pool.find((x) => !used.has(x.slug) && pred(x));
    if (p) {
      out[i] = p.slug;
      used.add(p.slug);
    }
  };
  formation.slots.forEach((s, i) => take(i, (p) => p.position === s.role));
  formation.slots.forEach((s, i) => take(i, (p) => positionToGroup(p.position) === positionToGroup(s.role)));
  formation.slots.forEach((s, i) => take(i, (p) => (s.role === 'GK') === (p.position === 'GK') && s.role !== 'GK'));
  return out;
}

/** Put `slug` in `index`. If it is already on the pitch the two players swap; a bench player bumps the occupant. */
export function assign(slots: (string | null)[], index: number, slug: string): (string | null)[] {
  const next = [...slots];
  const from = next.indexOf(slug);
  if (from === index) return next;
  const prev = next[index] ?? null;
  if (from >= 0) next[from] = prev;
  next[index] = slug;
  return next;
}

export function swapSlots(slots: (string | null)[], a: number, b: number): (string | null)[] {
  const next = [...slots];
  [next[a], next[b]] = [next[b] ?? null, next[a] ?? null];
  return next;
}

export const clearSlot = (slots: (string | null)[], index: number): (string | null)[] =>
  slots.map((s, i) => (i === index ? null : s));
