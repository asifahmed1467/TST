import { players as rosterSource } from './players';
import { simulatePlayers } from './simulate';
import { mergePlayers } from './playerMerge';
import { usePlayerEditsStore } from '@/store/usePlayerEditsStore';
import type { Player, PositionGroup, Position, Tier } from '@/types/player';

export type SortKey = 'overall' | 'name' | 'jersey' | 'joined';

const GROUPS: Record<Position, PositionGroup> = {
  GK: 'GK', CB: 'DEF', LB: 'DEF', RB: 'DEF',
  DMF: 'MID', CMF: 'MID', AMF: 'MID', LMF: 'MID', RMF: 'MID',
  LWF: 'FWD', RWF: 'FWD', SS: 'FWD', CF: 'FWD',
};

export const positionToGroup = (pos: Position): PositionGroup => GROUPS[pos];

/** Dev-only: `?players=N` swaps in N generated dummies (0 = empty roster). */
function simulatedCount(): number | null {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('players');
  if (raw === null) return null;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 && n <= 200 ? n : null;
}

let cache: { key: number | null; edits: unknown; list: Player[] } | null = null;

export function getAllPlayers(): Player[] {
  const key = simulatedCount();
  const edits = usePlayerEditsStore.getState().edits;
  if (!cache || cache.key !== key || cache.edits !== edits) {
    cache = { key, edits, list: key === null ? mergePlayers(rosterSource, edits) : simulatePlayers(key) };
  }
  return cache.list;
}

export const getPlayerBySlug = (slug: string): Player | undefined =>
  getAllPlayers().find((p) => p.slug === slug);

export function getFeaturedPlayer(): Player | undefined {
  const all = getAllPlayers();
  return all.find((p) => p.featured) ?? all.find((p) => p.tier === 'legend') ?? all[0];
}

export const getByPositionGroup = (group: PositionGroup): Player[] =>
  getAllPlayers().filter((p) => positionToGroup(p.position) === group);

export const getByTier = (tier: Tier): Player[] => getAllPlayers().filter((p) => p.tier === tier);

export function sortPlayers(by: SortKey, list: Player[] = getAllPlayers()): Player[] {
  const copy = [...list];
  switch (by) {
    case 'overall': return copy.sort((a, b) => b.overall - a.overall);
    case 'name': return copy.sort((a, b) => a.name.localeCompare(b.name));
    case 'jersey': return copy.sort((a, b) => a.jerseyNumber - b.jerseyNumber);
    case 'joined': return copy.sort((a, b) => (a.joined ?? '9999').localeCompare(b.joined ?? '9999'));
  }
}

export function getPrevNext(slug: string): { prev?: Player; next?: Player } {
  const all = getAllPlayers();
  const i = all.findIndex((p) => p.slug === slug);
  if (i === -1 || all.length < 2) return {};
  return { prev: all[(i - 1 + all.length) % all.length], next: all[(i + 1) % all.length] };
}

export const tierColorVar = (tier: Tier): string =>
  ({ legend: 'var(--legend)', elite: 'var(--aura-3)', pro: 'var(--aura-1)', rising: 'var(--aura-2)' })[tier];

// ---- Matches & trophies (always go through these) ----
import { matches as matchesSource } from './matches';
import { trophies as trophiesSource } from './trophies';
import type { Match, MatchResult } from '@/types/match';
import type { Trophy } from '@/types/trophy';

export const getMatches = (limit?: number): Match[] => {
  const sorted = [...matchesSource].sort((a, b) => b.date.localeCompare(a.date));
  return limit ? sorted.slice(0, limit) : sorted;
};
export const getTrophies = (): Trophy[] => [...trophiesSource].sort((a, b) => b.date.localeCompare(a.date));
export const matchResult = (m: Match): MatchResult =>
  m.scoreFor > m.scoreAgainst ? 'W' : m.scoreFor < m.scoreAgainst ? 'L' : 'D';
