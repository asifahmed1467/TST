export interface Match {
  id: string;
  date: string; // ISO
  opponent: string;
  scoreFor: number;
  scoreAgainst: number;
  competition: string;
  highlightsUrl?: string;
}

export type MatchResult = 'W' | 'D' | 'L';
