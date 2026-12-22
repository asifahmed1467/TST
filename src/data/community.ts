// Two communities (COBEG + eFOB) and the combined overall view.
// eFOB comes from src/data/generated/community.json (refreshed twice a day by scripts/scrape-community.ts).
// COBEG comes from the same JSON (cobegbd.com club API); the old snapshot (clubStats.ts + player `record`) is only a fallback.
import raw from './generated/community.json';
import { clubMatches } from './clubStats';
import { getAllPlayers } from './selectors';
import type { Player } from '@/types/player';

export interface Line { played: number; wins: number; draws: number; losses: number; gf: number; ga: number }
export interface EfobPlayerStat extends Line { motm: number; rank: number; profileId: number | null; points: number }
export type CommunityId = 'cobeg' | 'efob';

export const COMMUNITIES: { id: CommunityId; label: string; tone: string }[] = [
  { id: 'cobeg', label: 'COBEG', tone: 'var(--aura-1)' },
  { id: 'efob', label: 'eFOB', tone: 'var(--aura-2)' },
];

export const updatedAt: string = raw.updatedAt;
const e = raw.efob;
export const efobSource = e.source;

const cb = (raw as { cobeg?: { source: string; club: { matches: number; wins: number; draws: number; losses: number; gf: number; ga: number }; players: Record<string, { played: number; wins: number; draws: number; losses: number; goals: number }> } }).cobeg;
export const cobegSource = cb?.source ?? 'https://cobegbd.com/club/1145/';

export const cobegClub: Line = cb
  ? { played: cb.club.matches, wins: cb.club.wins, draws: cb.club.draws, losses: cb.club.losses, gf: cb.club.gf, ga: cb.club.ga }
  : { played: clubMatches.played, wins: clubMatches.wins, draws: clubMatches.draws, losses: clubMatches.losses, gf: clubMatches.gf, ga: clubMatches.ga };
export const efobClub: Line & { motm: number } = {
  played: e.club.matches, wins: e.club.wins, draws: e.club.draws, losses: e.club.losses, gf: e.club.gf, ga: e.club.ga, motm: e.club.motm,
};

const sum = (a: Line, b: Line): Line => ({
  played: a.played + b.played, wins: a.wins + b.wins, draws: a.draws + b.draws, losses: a.losses + b.losses, gf: a.gf + b.gf, ga: a.ga + b.ga,
});
export const overallClub: Line = sum(cobegClub, efobClub);
export const winRate = (l: Line) => (l.played ? Math.round((l.wins / l.played) * 1000) / 10 : 0);

const efobPlayers = e.players as Record<string, { m: number; w: number; d: number; l: number; gf: number; ga: number; motm: number; rank: number; profileId: number | null; pts: number }>;

export function cobegOf(p: Player): Line | null {
  const live = cb?.players[p.slug];
  if (live) return { played: live.played, wins: live.wins, draws: live.draws, losses: live.losses, gf: live.goals, ga: 0 };
  const r = p.record;
  return r ? { played: r.played, wins: r.wins, draws: r.draws, losses: r.losses, gf: 0, ga: 0 } : null;
}
export function efobOf(p: Player): EfobPlayerStat | null {
  const r = efobPlayers[p.slug];
  return r ? { played: r.m, wins: r.w, draws: r.d, losses: r.l, gf: r.gf, ga: r.ga, motm: r.motm, rank: r.rank, profileId: r.profileId, points: r.pts } : null;
}

export interface PlayerCommunity { player: Player; cobeg: Line | null; efob: EfobPlayerStat | null; total: Line }
const ZERO: Line = { played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 };

export function getPlayerCommunity(): PlayerCommunity[] {
  return getAllPlayers().map((player) => {
    const cobeg = cobegOf(player), efob = efobOf(player);
    return { player, cobeg, efob, total: sum(cobeg ?? ZERO, efob ?? ZERO) };
  }).filter((r) => r.cobeg || r.efob).sort((a, b) => b.total.played - a.total.played);
}
export const getCommunityFor = (p: Player) => ({ cobeg: cobegOf(p), efob: efobOf(p) });
