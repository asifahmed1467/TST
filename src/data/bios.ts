// Short, honest player bios generated from real match numbers (COBEG + eFOB). A hand-written `player.bio` always wins.
import type { Player, Position } from '@/types/player';
import { getCommunityFor, winRate, type Line } from './community';

const ROLE: Record<Position, string> = {
  GK: 'goalkeeper', CB: 'centre-back', LB: 'left-back', RB: 'right-back', DMF: 'holding midfielder', CMF: 'central midfielder',
  AMF: 'attacking midfielder', LMF: 'left midfielder', RMF: 'right midfielder', LWF: 'left winger', RWF: 'right winger', SS: 'second striker', CF: 'centre-forward',
};
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const pick = <T,>(arr: T[], seed: number) => arr[seed % arr.length];
const sum = (a: Line | null, b: Line | null) => ({
  played: (a?.played ?? 0) + (b?.played ?? 0), wins: (a?.wins ?? 0) + (b?.wins ?? 0), draws: (a?.draws ?? 0) + (b?.draws ?? 0), losses: (a?.losses ?? 0) + (b?.losses ?? 0), gf: 0, ga: 0,
});

export interface BioInfo { text: string; label: string }

export function playerBio(p: Player): BioInfo {
  const { cobeg, efob } = getCommunityFor(p);
  const t = sum(cobeg, efob);
  const first = p.name.split(' ')[0];
  const role = ROLE[p.position];
  const s = hash(p.slug);
  if (p.bio) return { text: p.bio, label: 'Founder' };

  if (t.played < 5) {
    return { label: 'New arrival', text: `${first} is the newest ${role} in the squad. The match record is still being written — every game from here counts toward the first chapter.` };
  }
  const wr = winRate(t);
  const best = cobeg && efob ? (winRate(cobeg) >= winRate(efob) ? 'COBEG' : 'eFOB') : cobeg ? 'COBEG' : 'eFOB';
  const both = cobeg && efob;

  const volume = pick([`${t.played} matches`, `${t.played} games played`], s >>> 2);
  const rate = wr >= 65 ? `${Math.round(wr)}% wins` : wr >= 55 ? `${Math.round(wr)}% wins` : wr >= 48 ? `${Math.round(wr)}% wins` : `${Math.round(wr)}% wins so far`;

  let label: string;
  let opener: string;
  if (t.played >= 300 && wr >= 55) { label = 'Pillar'; opener = pick([`${first} is a pillar of the squad`, `${first} is the engine this team runs on`, `${first} anchors the ${role} line`], s); }
  else if (t.played >= 200) { label = 'Veteran'; opener = pick([`${first} is a seasoned ${role}`, `${first} brings veteran calm at ${role}`, `${first} has seen it all as a ${role}`, `${first} is a steady hand at ${role}`], s); }
  else if (wr >= 65) { label = 'Winner'; opener = pick([`${first} is a proper winner at ${role}`, `${first} makes winning look easy`], s); }
  else if (t.played >= 60) { label = 'Regular'; opener = pick([`${first} is a dependable ${role}`, `${first} is a regular fixture at ${role}`, `${first} keeps showing up as ${role}`], s); }
  else { label = 'Rising'; opener = pick([`${first} is a rising ${role}`, `${first} is making a name at ${role}`], s); }

  const split = both ? ` Best in ${best}.` : ` ${best} player.`;
  const tail = wr >= 60 ? pick([' The record backs it up.', ' Wins that count.'], s >>> 3) : wr < 48 ? pick([' Room to grow.', ' Form is coming.'], s >>> 3) : pick([' Always in the fight.', ' Never out of a game.'], s >>> 3);
  return { label, text: `${opener}: ${volume}, ${rate}.${split}${tail}` };
}
