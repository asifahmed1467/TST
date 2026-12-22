/// <reference lib="dom" />
/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { players } from '../src/data/players';
import { validatePlayers } from '../src/data/schema';
import { simulatePlayers } from '../src/data/simulate';
import { positionToGroup, sortPlayers, type SortKey } from '../src/data/selectors';
import type { Player } from '../src/types/player';

describe('roster data', () => {
  it('ships valid placeholder players', () => {
    expect(players.length).toBeGreaterThan(0);
    expect(validatePlayers(players)).toEqual([]);
  });

  it.each([0, 1, 3, 12, 20, 40])('simulated roster of %i is valid', (n) => {
    const list = simulatePlayers(n);
    expect(list).toHaveLength(n);
    expect(validatePlayers(list)).toEqual([]);
  });

  it('flags duplicate jersey numbers and slugs', () => {
    const dup = [players[0], { ...players[1], jerseyNumber: players[0].jerseyNumber, slug: players[0].slug }];
    const problems = validatePlayers(dup);
    expect(problems.some((p) => p.includes('duplicate jersey'))).toBe(true);
    expect(problems.some((p) => p.includes('duplicate slug'))).toBe(true);
  });

  it('flags out-of-range stats and bad slugs', () => {
    const bad = { ...players[0], overall: 120, slug: 'Bad Slug' } as Player;
    const problems = validatePlayers([bad]);
    expect(problems.some((p) => p.includes('overall'))).toBe(true);
    expect(problems.some((p) => p.includes('slug'))).toBe(true);
  });

  it('simulation is deterministic', () => {
    expect(simulatePlayers(12)).toEqual(simulatePlayers(12));
  });
});

describe.each([0, 1, 3, 12, 40])('selectors with %i players', (n) => {
  const list = simulatePlayers(n);

  it.each<SortKey>(['overall', 'name', 'jersey', 'joined'])('sortPlayers(%s) keeps length and does not mutate', (key) => {
    const before = list.map((p) => p.id);
    const sorted = sortPlayers(key, list);
    expect(sorted).toHaveLength(n);
    expect(list.map((p) => p.id)).toEqual(before);
    expect(new Set(sorted.map((p) => p.id)).size).toBe(n);
  });

  it('sorts by overall descending and jersey ascending', () => {
    const o = sortPlayers('overall', list).map((p) => p.overall);
    expect(o).toEqual([...o].sort((a, b) => b - a));
    const j = sortPlayers('jersey', list).map((p) => p.jerseyNumber);
    expect(j).toEqual([...j].sort((a, b) => a - b));
  });

  it('every position maps to a group', () => {
    for (const p of list) expect(['GK', 'DEF', 'MID', 'FWD']).toContain(positionToGroup(p.position));
  });
});

describe('prev/next wrap-around (module default roster)', () => {
  // getPrevNext reads the real roster (import.meta.env.DEV + window absent in node => no simulation).
  it('wraps at both ends and returns {} for unknown slug', async () => {
    const { getPrevNext, getAllPlayers, getFeaturedPlayer, getPlayerBySlug } = await import('../src/data/selectors');
    const all = getAllPlayers();
    expect(getPrevNext('no-such-player')).toEqual({});
    expect(getPrevNext(all[0].slug).prev?.slug).toBe(all[all.length - 1].slug);
    expect(getPrevNext(all[all.length - 1].slug).next?.slug).toBe(all[0].slug);
    expect(getPlayerBySlug(all[0].slug)).toBe(all[0]);
    expect(getFeaturedPlayer()).toBeDefined();
  });
});
