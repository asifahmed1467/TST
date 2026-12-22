import type { Line } from '@/data/community';

export type MatchKind = 'friendly' | 'online' | 'cobeg' | 'efob';
export interface SubmittedMatch {
  id: string; slug: string; player: string; opponent: string; own: number; opp: number; result: 'W' | 'D' | 'L';
  kind: MatchKind; counted: boolean; date: string; goals?: number; assists?: number; image?: string; createdAt: string;
}

export const KIND_LABEL: Record<MatchKind, string> = {
  friendly: 'Friendly / room match', online: 'Online match (not COBEG/eFOB)', cobeg: 'COBEG match', efob: 'eFOB match',
};

export async function fetchSubmitted(): Promise<SubmittedMatch[]> {
  const r = await fetch('/api/stats');
  if (!r.ok) throw new Error('Could not load stats');
  return ((await r.json()) as { matches: SubmittedMatch[] }).matches;
}

export async function postMatch(input: Record<string, unknown>): Promise<SubmittedMatch> {
  const r = await fetch('/api/stats', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) });
  const data = (await r.json().catch(() => ({}))) as { match?: SubmittedMatch; error?: string };
  if (!r.ok || !data.match) throw new Error(data.error ?? 'Could not save the match');
  return data.match;
}

const ZERO: Line = { played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 };
export function addMatch(l: Line, m: SubmittedMatch): Line {
  return {
    played: l.played + 1, wins: l.wins + (m.result === 'W' ? 1 : 0), draws: l.draws + (m.result === 'D' ? 1 : 0),
    losses: l.losses + (m.result === 'L' ? 1 : 0), gf: l.gf + m.own, ga: l.ga + m.opp,
  };
}
/** Only matches flagged `counted` change Overall (COBEG/eFOB matches are already in the scraped totals). */
export function totalsFrom(matches: SubmittedMatch[]): { club: Line; bySlug: Record<string, Line> } {
  let club = ZERO; const bySlug: Record<string, Line> = {};
  for (const m of matches) {
    if (!m.counted) continue;
    club = addMatch(club, m);
    bySlug[m.slug] = addMatch(bySlug[m.slug] ?? ZERO, m);
  }
  return { club, bySlug };
}
export const addLines = (a: Line, b: Line): Line => ({
  played: a.played + b.played, wins: a.wins + b.wins, draws: a.draws + b.draws, losses: a.losses + b.losses, gf: a.gf + b.gf, ga: a.ga + b.ga,
});

export interface OppHit { id: string; type: 'player' | 'club'; name: string; club: string }
/** Every registered COBEG player and club (live search; nothing stored here). */
export async function searchOpponents(q: string, signal?: AbortSignal): Promise<OppHit[]> {
  const r = await fetch(`/api/cobeg-search?q=${encodeURIComponent(q)}`, { signal });
  if (!r.ok) return [];
  return ((await r.json()) as { results: OppHit[] }).results;
}

export interface ClubHit { id: string; name: string }
export async function searchClubs(q: string, signal?: AbortSignal): Promise<ClubHit[]> {
  const r = await fetch(`/api/cobeg-club?q=${encodeURIComponent(q)}`, { signal });
  return r.ok ? ((await r.json()) as { clubs: ClubHit[] }).clubs : [];
}
export async function clubPlayers(id: string, signal?: AbortSignal): Promise<string[]> {
  const r = await fetch(`/api/cobeg-club?id=${encodeURIComponent(id)}`, { signal });
  if (!r.ok) throw new Error('Could not load that club right now.');
  return ((await r.json()) as { players: string[] }).players;
}
