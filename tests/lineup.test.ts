/// <reference lib="dom" />
/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { simulatePlayers } from '../src/data/simulate';
import { formations, getFormation } from '../src/data/formations';
import { buildShareUrl, decodeLineup, encodeLineup, LINEUP_SLOTS } from '../src/pages/tactics/lineupUrl';
import { assign, autoFill, clearSlot, swapSlots } from '../src/pages/tactics/lineupLogic';

const names = formations.map((f) => f.name);
const pool = simulatePlayers(40);
const slugs = pool.map((p) => p.slug);

describe('lineupUrl', () => {
  it('round-trips', () => {
    const slots = Array.from({ length: LINEUP_SLOTS }, (_, i) => (i % 2 ? slugs[i] : null));
    const q = encodeLineup({ formation: '4-3-3', slots });
    expect(decodeLineup(q, slugs, names)).toEqual({ formation: '4-3-3', slots });
  });
  it('omits l when empty', () => {
    expect(encodeLineup({ formation: '4-4-2', slots: Array(11).fill(null) })).toBe('f=4-4-2');
  });
  it('rejects missing/unknown formation', () => {
    expect(decodeLineup('', slugs, names)).toBeNull();
    expect(decodeLineup('f=9-9-9', slugs, names)).toBeNull();
  });
  it('drops unknown, duplicate and malformed slugs, pads/trims', () => {
    const r = decodeLineup(`f=4-3-3&l=${slugs[0]},${slugs[0]},nope,<script>,${slugs[1]}`, slugs, names)!;
    expect(r.slots).toHaveLength(LINEUP_SLOTS);
    expect(r.slots.slice(0, 5)).toEqual([slugs[0], null, null, null, slugs[1]]);
    const long = decodeLineup(`f=4-3-3&l=${slugs.slice(0, 20).join(',')}`, slugs, names)!;
    expect(long.slots).toHaveLength(LINEUP_SLOTS);
  });
  it('builds share url', () => {
    expect(buildShareUrl('https://x.test/', { formation: '4-3-3', slots: [slugs[0]] })).toMatch(/^https:\/\/x\.test\/tactics\?f=4-3-3&l=/);
  });
});

describe('lineupLogic', () => {
  it.each([0, 1, 3, 12, 40])('autoFill with %i players: no duplicates, never over pool', (n) => {
    for (const f of formations) {
      const out = autoFill(f, simulatePlayers(n));
      expect(out).toHaveLength(11);
      const filled = out.filter(Boolean) as string[];
      expect(new Set(filled).size).toBe(filled.length);
      expect(filled.length).toBeLessThanOrEqual(n);
    }
  });
  it('autoFill never puts outfielder in goal or GK outfield', () => {
    const f = getFormation('4-3-3');
    const out = autoFill(f, pool);
    out.forEach((slug, i) => {
      if (!slug) return;
      const p = pool.find((x) => x.slug === slug)!;
      expect(p.position === 'GK').toBe(f.slots[i].role === 'GK');
    });
  });
  it('assign swaps when already on pitch, bumps otherwise', () => {
    expect(assign(['a', 'b', null], 1, 'a')).toEqual(['b', 'a', null]);
    expect(assign(['a', 'b', null], 2, 'a')).toEqual([null, 'b', 'a']);
    expect(assign(['a', 'b'], 1, 'c')).toEqual(['a', 'c']);
    expect(assign(['a', 'b'], 0, 'a')).toEqual(['a', 'b']);
  });
  it('swapSlots and clearSlot are immutable', () => {
    const s = ['a', null, 'c'];
    expect(swapSlots(s, 0, 1)).toEqual([null, 'a', 'c']);
    expect(clearSlot(s, 2)).toEqual(['a', null, null]);
    expect(s).toEqual(['a', null, 'c']);
  });
});
