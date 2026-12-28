export type Result = 'W' | 'D' | 'L';

/** Win rate = (W + D/2) / P x 100, one decimal. 0 when nothing was played. */
export function winRate(w: number, d: number, p: number): number {
  return p > 0 ? Math.round(((w + d / 2) / p) * 1000) / 10 : 0;
}

export function resultOf(gf: number, ga: number): Result {
  return gf > ga ? 'W' : gf < ga ? 'L' : 'D';
}

export interface MatchLike { player_slug: string; match_date: string; opponent: string; goals_for: number; goals_against: number }

/** Same player, day, opponent and score as an existing entry: probably pressed twice. */
export function isDuplicate(existing: MatchLike[], m: MatchLike): boolean {
  const o = m.opponent.trim().toLowerCase();
  return existing.some((e) => e.player_slug === m.player_slug && e.match_date === m.match_date
    && e.opponent.trim().toLowerCase() === o && e.goals_for === m.goals_for && e.goals_against === m.goals_against);
}
