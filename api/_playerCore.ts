// Validation for admin player edits. Pure (no I/O) so it can be unit-tested.
const POSITIONS = ['GK', 'CB', 'LB', 'RB', 'DMF', 'CMF', 'AMF', 'LMF', 'RMF', 'LWF', 'RWF', 'SS', 'CF'];
const TIERS = ['legend', 'elite', 'pro', 'rising'];
const FEET = ['Left', 'Right', 'Both'];
const STAT_KEYS = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'];

// eslint-disable-next-line no-control-regex
const text = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const int = (v: unknown, min: number, max: number) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : null; };
const link = (v: unknown) => { const s = text(v, 300); return /^(https:\/\/|\/)[^\s]*$/.test(s) ? s : ''; };

export type PlayerPatch = Record<string, unknown>;
export const slugOk = (s: string) => /^[a-z0-9-]{2,60}$/.test(s);
export const makeSlug = (name: string) => text(name, 60).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Keeps only known fields, trims and range-checks them. Empty string = clear the field. */
export function cleanPatch(input: Record<string, unknown>): { ok: true; value: PlayerPatch } | { ok: false; error: string } {
  const out: PlayerPatch = {};
  const has = (k: string) => Object.prototype.hasOwnProperty.call(input, k);
  const strs: [string, number][] = [['name', 60], ['gamertag', 40], ['role', 40], ['country', 40], ['playStyle', 60], ['signatureSkill', 60], ['quote', 200], ['bio', 700], ['joined', 20], ['uid', 40], ['device', 80]];
  for (const [k, max] of strs) if (has(k)) out[k] = text(input[k], max);
  if (has('name') && String(out.name).length < 2) return { ok: false, error: 'Name must be at least 2 characters.' };
  if (has('position')) { if (!POSITIONS.includes(String(input.position))) return { ok: false, error: 'Unknown position.' }; out.position = input.position; }
  if (has('tier')) { if (!TIERS.includes(String(input.tier))) return { ok: false, error: 'Unknown tier.' }; out.tier = input.tier; }
  if (has('preferredFoot')) { const f = String(input.preferredFoot ?? ''); if (f && !FEET.includes(f)) return { ok: false, error: 'Unknown foot.' }; out.preferredFoot = f || undefined; }
  if (has('jerseyNumber')) { const n = int(input.jerseyNumber, 0, 999); if (n === null) return { ok: false, error: 'Shirt number must be 0 to 999.' }; out.jerseyNumber = n; }
  if (has('overall')) { const n = int(input.overall, 1, 99); if (n === null) return { ok: false, error: 'Overall must be 1 to 99.' }; out.overall = n; }
  if (has('verified')) { const n = int(input.verified, 0, 3); if (n === null) return { ok: false, error: 'Verified must be 0 to 3.' }; out.verified = n; }
  if (has('featured')) out.featured = Boolean(input.featured);
  if (has('freeAgent')) out.freeAgent = Boolean(input.freeAgent);
  if (has('photo')) { const p = link(input.photo); if (input.photo && !p) return { ok: false, error: 'Photo must be an https link or a /path.' }; out.photo = p; }
  if (has('stats')) {
    const s = (input.stats ?? {}) as Record<string, unknown>, o: Record<string, number> = {};
    for (const k of STAT_KEYS) { const n = int(s[k], 1, 99); if (n === null) return { ok: false, error: `${k} must be 1 to 99.` }; o[k] = n; }
    out.stats = o;
  }
  if (has('socials')) {
    const s = (input.socials ?? {}) as Record<string, unknown>, o: Record<string, string> = {};
    for (const k of ['youtube', 'tiktok', 'facebook']) { const raw = String(s[k] ?? '').trim(); if (!raw) continue; const l = link(raw); if (!l) return { ok: false, error: `${k} link must start with https://` }; o[k] = l; }
    out.socials = o;
  }
  return { ok: true, value: out };
}

/** A brand-new player needs the basics filled in. */
export function completeNewPlayer(slug: string, patch: PlayerPatch): { ok: true; value: PlayerPatch } | { ok: false; error: string } {
  const need = ['name', 'position', 'tier', 'overall', 'jerseyNumber', 'stats'];
  for (const k of need) if (patch[k] === undefined) return { ok: false, error: `New player needs: ${k}.` };
  return { ok: true, value: { id: slug, slug, ...patch } };
}
