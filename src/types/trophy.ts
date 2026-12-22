export type TrophyType = 'cup' | 'medal' | 'star';

export interface Trophy {
  id: string;
  name: string;
  competition: string;
  date: string; // ISO
  type: TrophyType;
  description?: string;
}
