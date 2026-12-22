// Share-lineup URL encoding (§5.3): `?f=4-3-3&l=player-01,player-02,,player-04,...`
// `l` holds one player slug per formation slot (same order as formations.ts), empty = open slot.
// Pure and framework-free so it is trivially unit-testable.

export interface LineupState {
  formation: string;
  /** One entry per formation slot: player slug or null. */
  slots: (string | null)[];
}

export const LINEUP_SLOTS = 11;
const SLUG = /^[a-z0-9][a-z0-9-]*$/;

export function encodeLineup(state: LineupState): string {
  const p = new URLSearchParams();
  p.set('f', state.formation);
  if (state.slots.some(Boolean)) p.set('l', state.slots.map((s) => s ?? '').join(','));
  return p.toString();
}

/**
 * Returns null when the query has no valid formation. Unknown / duplicate / malformed slugs
 * become open slots; the slot array is always padded or trimmed to `slotCount`.
 */
export function decodeLineup(
  search: string,
  validSlugs: Iterable<string>,
  formationNames: string[],
  slotCount = LINEUP_SLOTS,
): LineupState | null {
  const params = new URLSearchParams(search);
  const formation = params.get('f');
  if (!formation || !formationNames.includes(formation)) return null;
  const valid = new Set(validSlugs);
  const seen = new Set<string>();
  const raw = (params.get('l') ?? '').split(',');
  const slots: (string | null)[] = Array.from({ length: slotCount }, (_, i) => {
    const s = raw[i]?.trim() ?? '';
    if (!s || !SLUG.test(s) || !valid.has(s) || seen.has(s)) return null;
    seen.add(s);
    return s;
  });
  return { formation, slots };
}

export const buildShareUrl = (origin: string, state: LineupState, path = '/tactics') =>
  `${origin.replace(/\/$/, '')}${path}?${encodeLineup(state)}`;
