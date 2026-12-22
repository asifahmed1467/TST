import type { Position } from './player';

export interface FormationSlot {
  role: Position;
  /** 0..1 left → right */
  x: number;
  /** 0..1 own goal → opponent goal */
  y: number;
}

export interface Formation {
  name: string;
  slots: FormationSlot[]; // always 11
}
