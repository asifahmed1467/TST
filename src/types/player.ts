export type Position =
  | 'GK' | 'CB' | 'LB' | 'RB'
  | 'DMF' | 'CMF' | 'AMF' | 'LMF' | 'RMF'
  | 'LWF' | 'RWF' | 'SS' | 'CF';

export type PositionGroup = 'GK' | 'DEF' | 'MID' | 'FWD';
export type Tier = 'legend' | 'elite' | 'pro' | 'rising';

export interface PlayerStats {
  pace: number; shooting: number; passing: number;
  dribbling: number; defending: number; physical: number;
}

export interface SeasonStats {
  matches: number; goals: number; assists: number;
  motm?: number; cleanSheets?: number;
}

export interface PlayerRecord {
  played: number; wins: number; draws: number; losses: number;
  /** (W + D/2) / PL x 100 */
  winRate: number;
  /** Share of the club's all-time goals, in percent. */
  contribution: number;
}

export interface Player {
  id: string;
  slug: string;
  name: string;
  gamertag?: string;
  role?: string;
  position: Position;
  jerseyNumber: number;
  tier: Tier;
  overall: number;
  stats: PlayerStats;
  season?: SeasonStats;
  photo?: string;
  photoCutout?: boolean;
  country?: string;
  preferredFoot?: 'Left' | 'Right' | 'Both';
  playStyle?: string;
  signatureSkill?: string;
  quote?: string;
  bio?: string;
  joined?: string;
  featured?: boolean;
  socials?: { youtube?: string; tiktok?: string; facebook?: string };
  highlights?: string[];
  /** Club-registered details copied from the club's public COBEG squad page. */
  uid?: string;
  device?: string;
  freeAgent?: boolean;
  /** COBEG verification level 0-3. */
  verified?: number;
  /** All-time match record scraped from the club's COBEG Match Stats tab. */
  record?: PlayerRecord;
}
