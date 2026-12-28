// Pure helpers for screenshot-submitted matches (kept free of I/O so tests can import them).
export type MatchKind = 'friendly' | 'online' | 'cobeg' | 'efob';
export interface SubmittedMatch {
  id: string; slug: string; player: string; opponent: string;
  own: number; opp: number; result: 'W' | 'D' | 'L';
  kind: MatchKind; counted: boolean; date: string; goals?: number; assists?: number;
  image?: string; createdAt: string;
}

// eslint-disable-next-line no-control-regex
export const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
export const resultOf = (own: number, opp: number): 'W' | 'D' | 'L' => (own > opp ? 'W' : own === opp ? 'D' : 'L');
export const KINDS: MatchKind[] = ['friendly', 'online', 'cobeg', 'efob'];
/** COBEG/eFOB matches are already in the scraped totals, so only the others are added on top. */
export const isCounted = (k: MatchKind) => k === 'friendly' || k === 'online';
export const dhakaDay = (d: Date) => new Date(d.getTime() + 6 * 3600_000).toISOString().slice(0, 10);
export const dedupKey = (m: Pick<SubmittedMatch, 'slug' | 'opponent' | 'own' | 'opp' | 'date'>) =>
  [m.slug, m.opponent.toLowerCase().replace(/[^a-z0-9]/g, ''), m.own, m.opp, m.date].join('|');

export type Validated = { ok: true; value: Omit<SubmittedMatch, 'id' | 'createdAt' | 'image'> } | { ok: false; error: string };

export function validateSubmission(body: Record<string, unknown>, now = new Date()): Validated {
  const slug = clean(body.slug, 60), player = clean(body.player, 60), opponent = clean(body.opponent, 50);
  if (!/^[a-z0-9-]{2,60}$/.test(slug) || !player) return { ok: false, error: 'Pick your player name.' };
  if (!opponent) return { ok: false, error: 'Enter the opponent name.' };
  const own = Number(body.own), opp = Number(body.opp);
  const goodScore = (n: number) => Number.isInteger(n) && n >= 0 && n <= 30;
  if (!goodScore(own) || !goodScore(opp)) return { ok: false, error: 'Scores must be whole numbers from 0 to 30.' };
  const kind = KINDS.includes(body.kind as MatchKind) ? (body.kind as MatchKind) : 'friendly';
  const date = clean(body.date, 10) || dhakaDay(now);
  const t = Date.parse(date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== date) return { ok: false, error: 'Date is not valid.' };
  if (t > now.getTime() + 36 * 3600_000) return { ok: false, error: 'Date cannot be in the future.' };
  if (t < now.getTime() - 400 * 86400_000) return { ok: false, error: 'Date is too old.' };
  const opt = (v: unknown) => {
    if (v === undefined || v === null || v === '') return undefined;
    const n = Number(v);
    return Number.isInteger(n) && n >= 0 && n <= 30 ? n : NaN;
  };
  const goals = opt(body.goals), assists = opt(body.assists);
  if (Number.isNaN(goals) || Number.isNaN(assists)) return { ok: false, error: 'Goals and assists must be whole numbers.' };
  return { ok: true, value: { slug, player, opponent, own, opp, result: resultOf(own, opp), kind, counted: isCounted(kind), date, goals, assists } };
}
