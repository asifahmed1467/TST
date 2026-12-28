// Scrapes eFOB (efob.net) and COBEG (cobegbd.com) for the club's record + every roster player's stats and writes
// src/data/generated/community.json. Each source is independent: if one fails, its previous data is kept.
// Usage: tsx scripts/scrape-community.ts
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { players } from '../src/data/players';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = resolve(ROOT, 'src/data/generated/community.json');
const BASE = 'https://www.efob.net';
const CLUB_RE = /scouts? of titans/i;
const UA = 'Mozilla/5.0 (compatible; TST-stats-bot/1.0)';

export interface EfobPlayer {
  profileId: number | null; rank: number; m: number; w: number; d: number; l: number;
  motm: number; gf: number; ga: number; gd: number; sevenPlus: number; pts: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function get(url: string): Promise<string> {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA } });
      if (res.ok) return await res.text();
    } catch { /* retry */ }
    await sleep(1000 * (i + 1));
  }
  throw new Error(`failed to fetch ${url}`);
}

const text = (h: string) => h.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const num = (s: string | undefined) => Number((s ?? '').replace(/[^0-9.-]/g, '')) || 0;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export function parseRankingRows(html: string) {
  const start = html.indexOf('<table');
  if (start < 0) return [];
  const table = html.slice(start, html.indexOf('</table>', start));
  return table.split(/<tr[\s>]/).slice(2).map((row) => {
    const cells = (row.match(/<td[\s\S]*?<\/td>/g) ?? []).map(text);
    const id = row.match(/player-profile\/(\d+)/)?.[1];
    return { cells, profileId: id ? Number(id) : null };
  }).filter((r) => r.cells.length >= 12);
}

function toPlayer(r: ReturnType<typeof parseRankingRows>[number]): EfobPlayer {
  const c = r.cells;
  return { profileId: r.profileId, rank: num(c[0]), m: num(c[2]), w: num(c[3]), d: num(c[4]), l: num(c[5]), motm: num(c[6]), gf: num(c[7]), ga: num(c[8]), gd: num(c[9]), sevenPlus: num(c[10]), pts: num(c[11]) };
}

const tok = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3);

/** Collects every row of our club that shows up when searching each distinct name token (paged). */
async function collectClubRows() {
  const tokens = [...new Set(players.flatMap((p) => tok(p.name)))];
  const pool = new Map<string, ReturnType<typeof parseRankingRows>[number]>();
  for (const t of tokens) {
    for (let page = 1; page <= 4; page++) {
      const html = await get(`${BASE}/player-rankings?search=${encodeURIComponent(t)}&season=overall&page=${page}`);
      const rows = parseRankingRows(html);
      for (const r of rows) if (CLUB_RE.test(r.cells[1] ?? '')) pool.set(String(r.profileId ?? r.cells[1]), r);
      if (rows.length < 20) break;
      await sleep(250);
    }
    await sleep(250);
  }
  return [...pool.values()];
}

const efobName = (r: { cells: string[] }) => r.cells[1].replace(/\s*The Scouts? Of Titans\s*$/i, '').trim();

/** Greedy best-overlap assignment of pool rows to roster players (each row used once). */
function assign(pool: Awaited<ReturnType<typeof collectClubRows>>) {
  const pairs: { slug: string; row: (typeof pool)[number]; score: number }[] = [];
  for (const p of players) {
    const pt = new Set(tok(p.name));
    for (const row of pool) {
      const rt = tok(efobName(row));
      const shared = rt.filter((t) => pt.has(t)).length;
      if (!shared) continue;
      const exact = norm(efobName(row)) === norm(p.name) ? 100 : 0;
      pairs.push({ slug: p.slug, row, score: exact + shared * 10 - Math.abs(rt.length - pt.size) });
    }
  }
  pairs.sort((a, b) => b.score - a.score);
  const usedSlug = new Set<string>(), usedRow = new Set<unknown>(), out: Record<string, EfobPlayer> = {};
  for (const c of pairs) {
    if (usedSlug.has(c.slug) || usedRow.has(c.row)) continue;
    const pTok = tok(players.find((p) => p.slug === c.slug)!.name);
    const shared = tok(efobName(c.row)).filter((t) => pTok.includes(t)).length;
    if (shared < 2 && c.score < 100) continue; // too weak to trust
    usedSlug.add(c.slug); usedRow.add(c.row);
    out[c.slug] = toPlayer(c.row);
    console.log(`ok   ${players.find((p) => p.slug === c.slug)!.name}  <-  ${efobName(c.row)}`);
  }
  return out;
}

const COBEG_CLUB_ID = 1145;
export interface CobegPlayer { played: number; wins: number; draws: number; losses: number; goals: number; contributionPct: number }

async function scrapeCobeg() {
  const res = await get(`https://cobegbd.com/api/club/mirror?id=${COBEG_CLUB_ID}&matches=1`);
  const j = JSON.parse(res) as {
    clubInfo: { name: string; allTimeRank: number };
    statistics: { matchAllTime: Record<string, number>; players: { name: string; matches: number; wins: number; draws: number; losses: number; goals: number; contributionPct: number }[] };
  };
  const byName = new Map(j.statistics.players.map((p) => [norm(p.name), p]));
  const out: Record<string, CobegPlayer> = {};
  for (const p of players) {
    const r = byName.get(norm(p.name));
    if (r) out[p.slug] = { played: r.matches, wins: r.wins, draws: r.draws, losses: r.losses, goals: r.goals, contributionPct: r.contributionPct };
    else console.log(`cobeg miss ${p.name}`);
  }
  const a = j.statistics.matchAllTime;
  return {
    source: `https://cobegbd.com/club/${COBEG_CLUB_ID}/`,
    club: { name: j.clubInfo.name, rank: j.clubInfo.allTimeRank, matches: a.played, wins: a.wins, draws: a.draws, losses: a.losses, gf: a.goalsFor, ga: a.goalsAgainst, cleanSheets: a.cleanSheets },
    players: out,
  };
}

async function main() {
  let prev: { efob?: { players?: Record<string, EfobPlayer> }; cobeg?: unknown } = {};
  if (existsSync(OUT)) prev = JSON.parse(readFileSync(OUT, 'utf8'));
  let cobeg = prev.cobeg;
  try { cobeg = await scrapeCobeg(); console.log('cobeg ok'); } catch (e) { console.error('COBEG scrape failed, keeping previous data:', e); }
  const clubsHtml = await get(`${BASE}/club/info`);
  const raw = clubsHtml.match(/const clubs = (\[.*\]);/)?.[1];
  if (!raw) throw new Error('clubs list not found on /club/info');
  const club = (JSON.parse(raw) as Record<string, unknown>[]).find((c) => CLUB_RE.test(String(c.name)));
  if (!club) throw new Error('club not found on eFOB');

  const found = assign(await collectClubRows());
  for (const p of players) if (!found[p.slug]) console.log(`miss ${p.name}`);

  // Keep last known values for players that failed this run, so a flaky run never wipes data.
  const merged = { ...(prev.efob?.players ?? {}), ...found };

  const out = {
    updatedAt: new Date().toISOString(),
    cobeg,
    efob: {
      source: `${BASE}/club/info`,
      club: {
        id: club.id, name: club.name, district: club.district, matches: club.total_matches, wins: club.wins,
        draws: club.draws, losses: club.losses, motm: club.motm, gf: club.gf, ga: club.ga, gd: club.gd,
        yellow: club.yellow_cards, red: club.red_cards,
      },
      players: merged,
    },
  };
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
  console.log(`\nWrote ${OUT} — ${Object.keys(found).length}/${players.length} players matched this run`);
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('scrape-community.ts')) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
