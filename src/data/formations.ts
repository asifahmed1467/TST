import type { Formation, FormationSlot } from '@/types/formation';
import type { Position } from '@/types/player';

const s = (role: Position, x: number, y: number): FormationSlot => ({ role, x, y });
const GK = s('GK', 0.5, 0.05);

export const formations: Formation[] = [
  {
    name: '4-3-3',
    slots: [GK, s('LB', 0.12, 0.25), s('CB', 0.37, 0.22), s('CB', 0.63, 0.22), s('RB', 0.88, 0.25),
      s('CMF', 0.3, 0.5), s('DMF', 0.5, 0.45), s('CMF', 0.7, 0.5),
      s('LWF', 0.15, 0.78), s('CF', 0.5, 0.85), s('RWF', 0.85, 0.78)],
  },
  {
    name: '4-2-3-1',
    slots: [GK, s('LB', 0.12, 0.25), s('CB', 0.37, 0.22), s('CB', 0.63, 0.22), s('RB', 0.88, 0.25),
      s('DMF', 0.35, 0.45), s('DMF', 0.65, 0.45),
      s('LMF', 0.15, 0.68), s('AMF', 0.5, 0.7), s('RMF', 0.85, 0.68), s('CF', 0.5, 0.88)],
  },
  {
    name: '4-4-2',
    slots: [GK, s('LB', 0.12, 0.25), s('CB', 0.37, 0.22), s('CB', 0.63, 0.22), s('RB', 0.88, 0.25),
      s('LMF', 0.12, 0.55), s('CMF', 0.37, 0.5), s('CMF', 0.63, 0.5), s('RMF', 0.88, 0.55),
      s('CF', 0.35, 0.85), s('SS', 0.65, 0.82)],
  },
  {
    name: '3-5-2',
    slots: [GK, s('CB', 0.25, 0.22), s('CB', 0.5, 0.2), s('CB', 0.75, 0.22),
      s('LMF', 0.08, 0.5), s('CMF', 0.32, 0.48), s('DMF', 0.5, 0.4), s('CMF', 0.68, 0.48), s('RMF', 0.92, 0.5),
      s('CF', 0.38, 0.85), s('SS', 0.62, 0.82)],
  },
  {
    name: '4-1-2-1-2',
    slots: [GK, s('LB', 0.12, 0.25), s('CB', 0.37, 0.22), s('CB', 0.63, 0.22), s('RB', 0.88, 0.25),
      s('DMF', 0.5, 0.4), s('CMF', 0.28, 0.52), s('CMF', 0.72, 0.52), s('AMF', 0.5, 0.68),
      s('CF', 0.38, 0.86), s('SS', 0.62, 0.84)],
  },
];

export const getFormation = (name: string): Formation => formations.find((f) => f.name === name) ?? formations[0];
