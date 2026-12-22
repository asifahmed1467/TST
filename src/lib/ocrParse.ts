// Turns raw OCR text from a match-result screenshot into suggested form values.
// It only suggests: the player always sees and can fix every field before saving.
export interface Parsed { own?: number; opp?: number; goals?: number; assists?: number; opponent?: string; player?: string }

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Fix the usual OCR digit mix-ups inside a score token. */
const digits = (s: string) => s.replace(/[oO]/g, '0').replace(/[lI|]/g, '1').replace(/[sS]/g, '5');

export function parseScore(text: string): { own: number; opp: number } | undefined {
  // "2 - 1", "2:1", "2 – 1"; ignore clock-like 12:34 (three+ digits or minutes) by requiring 1-2 digits each side.
  const re = /(?<![\d:])([0-9oOlI|sS]{1,2})\s*[-–—:]\s*([0-9oOlI|sS]{1,2})(?![\d:])/g;
  const found: { own: number; opp: number }[] = [];
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const own = Number(digits(m[1])), opp = Number(digits(m[2]));
    if (Number.isInteger(own) && Number.isInteger(opp) && own <= 30 && opp <= 30) found.push({ own, opp });
  }
  return found[0];
}

function statAfter(text: string, words: string[]): number | undefined {
  for (const w of words) {
    const m = new RegExp(`${w}\\s*[:\\-x×]?\\s*(\\d{1,2})(?!\\d)`, 'i').exec(text);
    if (m) return Number(m[1]);
  }
  return undefined;
}

export function parseOcrText(text: string, opponents: string[] = [], players: { slug: string; name: string }[] = []): Parsed {
  const out: Parsed = {};
  const score = parseScore(text);
  if (score) { out.own = score.own; out.opp = score.opp; }
  out.goals = statAfter(text, ['goals?', 'scored']);
  out.assists = statAfter(text, ['assists?']);

  const hay = ` ${norm(text)} `;
  const hit = [...opponents].sort((a, b) => b.length - a.length).find((o) => norm(o).length > 3 && hay.includes(` ${norm(o)} `));
  if (hit) out.opponent = hit;

  let best: { slug: string; n: number } | undefined;
  for (const p of players) {
    const toks = norm(p.name).split(' ').filter((t) => t.length > 2);
    const n = toks.filter((t) => hay.includes(` ${t} `)).length;
    if (n >= Math.min(2, toks.length) && n > 0 && (!best || n > best.n)) best = { slug: p.slug, n };
  }
  if (best) out.player = best.slug;
  return out;
}
