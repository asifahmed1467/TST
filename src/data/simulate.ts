import type { Player, Position, Tier } from '@/types/player';

const POSITIONS: Position[] = ['GK', 'CB', 'LB', 'RB', 'DMF', 'CMF', 'AMF', 'LMF', 'RMF', 'LWF', 'RWF', 'SS', 'CF'];
const TIERS: Tier[] = ['rising', 'pro', 'pro', 'elite', 'legend'];

/** Deterministic dummy roster used by the dev-only ?players=N query. */
export function simulatePlayers(n: number): Player[] {
  return Array.from({ length: n }, (_, i) => {
    const num = i + 1;
    const pad = String(num).padStart(2, '0');
    const base = 60 + ((i * 7) % 35);
    const position = POSITIONS[i % POSITIONS.length];
    return {
      id: `sim-${pad}`,
      slug: `sim-player-${pad}`,
      name: `Sim Player ${pad}`,
      position,
      jerseyNumber: num % 100,
      tier: i === 0 ? 'legend' : TIERS[i % TIERS.length],
      overall: Math.min(99, base),
      featured: i === 0,
      stats: {
        pace: 50 + ((i * 3) % 45), shooting: 50 + ((i * 5) % 45), passing: 50 + ((i * 7) % 45),
        dribbling: 50 + ((i * 11) % 45), defending: 50 + ((i * 13) % 45), physical: 50 + ((i * 17) % 45),
      },
      season: {
        matches: 10 + (i % 30), goals: i % 20, assists: i % 12, motm: i % 6,
        ...(position === 'GK' ? { cleanSheets: i % 9 } : {}),
      },
      joined: `2024-${String((i % 12) + 1).padStart(2, '0')}-01`,
    } satisfies Player;
  });
}
