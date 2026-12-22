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

export interface Header { left: string; right: string; leftScore: number; rightScore: number }

/**
 * Scoreboard strip like "LORD HUNTER 1 (logo) 1 TST-TERMINUS". The club logo between the digits
 * is read as junk (or nothing), so we take: name, digits, up to a few junk chars, digits, name.
 */
export function parseHeader(line: string): Header | undefined {
  const t = line.replace(/[|_]/g, ' ').replace(/\s+/g, ' ').trim();
  const m = /([A-Za-z][A-Za-z0-9 .'-]*?)\s+(\d{1,2})\s*(?:\S{1,3}\s*)?(\d{1,2})\s+([A-Za-z][A-Za-z0-9 .'-]*)$/.exec(t);
  if (!m) return undefined;
  const a = Number(m[2]), b = Number(m[3]);
  if (a > 30 || b > 30) return undefined;
  return { left: m[1].trim(), right: m[4].trim(), leftScore: a, rightScore: b };
}

// The tag is often misread (TST -> 757, T), so accept a few look-alikes before the dash.
export const clubTag = /^\s*(?:[T7][S5$][T7]|TSOT|[T7])\s*[-–_]\s*/i;

/** Names-only line such as "LORD HUNTER [I< [El 757-TERMINUS" (score digits are read separately). */
export function parseNamesLine(line: string): { left: string; right: string } | undefined {
  const toks = line.replace(/[|_]/g, ' ').trim().split(/\s+/);
  const last = toks[toks.length - 1];
  if (!last || toks.length < 2 || !/[A-Za-z]{3}/.test(last)) return undefined;
  const left: string[] = [];
  for (const t of toks.slice(0, -1)) { if (/^[A-Za-z0-9'.]{3,}$/.test(t)) left.push(t); else break; }
  return left.length ? { left: left.join(' '), right: last } : undefined;
}

export interface ScreenRead extends Parsed { phase?: 'half' | 'full'; ownSide?: 'left' | 'right' | 'unknown' }

/** Combines the header-strip text and the whole-image text into suggested values. */
export function parseScreen(
  headerText: string, fullText: string, opponents: string[] = [],
  players: { slug: string; name: string; gamertag?: string }[] = [],
  boxes?: { left?: number; right?: number },
): ScreenRead {
  const out: ScreenRead = parseOcrText(fullText, opponents, players);
  const both = `${fullText}\n${headerText}`;
  if (/h[a4]lf\s*-?\s*t[il1]me|1st\s*half/i.test(both)) out.phase = 'half';
  else if (/full\s*-?\s*t[il1]me/i.test(both)) out.phase = 'full';

  const lines = headerText.split('\n');
  let h = lines.map(parseHeader).find(Boolean);
  if (!h && boxes?.left !== undefined && boxes.right !== undefined) {
    const n = lines.map(parseNamesLine).find((x) => x && x.left.length > 2);
    if (n) h = { ...n, leftScore: boxes.left, rightScore: boxes.right };
  }
  if (!h) {
    if (boxes?.left !== undefined && boxes.right !== undefined) { out.own = boxes.left; out.opp = boxes.right; out.ownSide = 'unknown'; }
    return out;
  }
  if (boxes?.left !== undefined && boxes.right !== undefined) { h.leftScore = boxes.left; h.rightScore = boxes.right; }
  const leftTag = clubTag.test(h.left), rightTag = clubTag.test(h.right);
  const side = rightTag && !leftTag ? 'right' : leftTag && !rightTag ? 'left' : 'unknown';
  out.ownSide = side;
  const mine = side === 'right' ? { n: h.right, s: h.rightScore } : { n: h.left, s: h.leftScore };
  const other = side === 'right' ? { n: h.left, s: h.leftScore } : { n: h.right, s: h.rightScore };
  out.own = mine.s; out.opp = other.s;
  out.opponent = other.n.replace(clubTag, '').trim();
  const handle = mine.n.replace(clubTag, '').trim().toLowerCase();
  const p = handle.length > 2 && players.find((x) => (x.gamertag ?? '').toLowerCase() === handle || x.name.toLowerCase().split(' ').includes(handle));
  if (p) out.player = p.slug;
  return out;
}
