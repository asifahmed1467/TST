// Screenshot-submitted match results. GET lists them; POST adds one (already read + checked by the player in the browser).
// Storage: Neon Postgres (matches) + Vercel Blob (screenshots). Adding a match needs an account.
import { players } from '../src/data/players.js';
import { put } from '@vercel/blob';
import { getUser } from './_auth.js';
import { ensureSchema, sql } from './_db.js';
import { dedupKey, validateSubmission, type SubmittedMatch } from './_statsCore.js';

const MAX_IMG = 1_500_000;
const PER_PLAYER_PER_DAY = 10;
const hits = new Map<string, number[]>();

const json = (data: unknown, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': cache } });

function sniff(b: Uint8Array): { ext: string; type: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', type: 'image/jpeg' };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: 'png', type: 'image/png' };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return { ext: 'webp', type: 'image/webp' };
  return null;
}

const toMatch = (r: Record<string, unknown>): SubmittedMatch => ({
  id: r.id as string, slug: r.slug as string, player: r.player as string, opponent: r.opponent as string,
  own: r.own as number, opp: r.opp as number, result: r.result as SubmittedMatch['result'], kind: r.kind as SubmittedMatch['kind'],
  counted: r.counted as boolean, date: r.date as string, goals: (r.goals as number | null) ?? undefined, assists: (r.assists as number | null) ?? undefined,
  image: (r.image as string | null) ?? undefined, createdAt: new Date(r.created_at as string).toISOString(),
});

export async function GET() {
  try {
    await ensureSchema();
    const rows = await sql`select * from matches order by created_at desc limit 2000`;
    return json({ matches: rows.map(toMatch) }, 200, 'public, s-maxage=10, stale-while-revalidate=60');
  } catch (e) {
    console.error('stats GET failed', e);
    return json({ error: 'Could not load stats' }, 500);
  }
}

export async function DELETE(request: Request) {
  const user = await getUser(request).catch(() => null);
  if (!user) return json({ error: 'Log in first.' }, 401);
  const id = new URL(request.url).searchParams.get('id') ?? '';
  const rows = user.role === 'admin'
    ? await sql`delete from matches where id = ${id} returning id`
    : await sql`delete from matches where id = ${id} and user_id = ${user.id} returning id`;
  return rows.length ? json({ ok: true }) : json({ error: 'Not found or not yours.' }, 404);
}

export async function POST(request: Request) {
  const user = await getUser(request).catch(() => null);
  if (!user) return json({ error: 'Log in to add match stats.' }, 401);

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'x';
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 6) return json({ error: 'Slow down. Try again in a minute.' }, 429);
  hits.set(ip, recent);

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  if (body.website) return json({ ok: true }); // honeypot

  const v = validateSubmission(body, new Date(now));
  if (!v.ok) return json({ error: v.error }, 400);
  hits.set(ip, [...recent, now]); // only well-formed attempts count toward the limit
  // The player's name always comes from the roster (or an admin-added player), never from the request.
  await ensureSchema();
  const rosterName = (players.find((p) => p.slug === v.value.slug)?.name)
    ?? ((await sql`select data->>'name' as name from player_edits where slug = ${v.value.slug} and not hidden`)[0]?.name as string | undefined);
  if (!rosterName) return json({ error: 'Unknown player.' }, 400);
  v.value.player = rosterName;
  // A player adds stats only for their own player. First upload on an unlinked account claims that player.
  let linkNow = false;
  if (user.role !== 'admin') {
    if (!user.playerSlug) linkNow = true;
    else if (v.value.slug !== user.playerSlug) return json({ error: 'You can only add stats for your own player.' }, 403);
  }
  const oppClub = String(body.opponentClub ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) || null;

  await ensureSchema();
  const today = await sql`select count(*)::int as n from matches where user_id = ${user.id} and (created_at at time zone 'Asia/Dhaka')::date = (now() at time zone 'Asia/Dhaka')::date`;
  if ((today[0].n as number) >= PER_PLAYER_PER_DAY) return json({ error: `You already added ${PER_PLAYER_PER_DAY} matches today. Come back tomorrow.` }, 429);
  const same = await sql`select slug, opponent, own, opp, date from matches where slug = ${v.value.slug} and date = ${v.value.date}`;
  const key = dedupKey(v.value);
  if (same.some((m) => dedupKey(m as { slug: string; opponent: string; own: number; opp: number; date: string }) === key)) return json({ error: 'This match was already added.' }, 409);

  if (linkNow) await sql`update users set player_slug = ${v.value.slug} where id = ${user.id} and player_slug is null`;
  const id = `${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  let image: string | undefined;
  const dataUrl = typeof body.image === 'string' ? body.image : '';
  if (dataUrl) {
    const m = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!m) return json({ error: 'Screenshot must be a JPG, PNG or WebP.' }, 400);
    const bytes = Buffer.from(m[1], 'base64');
    if (bytes.length > MAX_IMG) return json({ error: 'Screenshot is too large (max 1.5 MB).' }, 413);
    const kind = sniff(bytes);
    if (!kind) return json({ error: 'Screenshot must be a JPG, PNG or WebP.' }, 400);
    image = (await put(`stats-img/${id}.${kind.ext}`, bytes, { access: 'public', contentType: kind.type, addRandomSuffix: false })).url;
  }

  const c = v.value;
  await sql`insert into matches (id, user_id, slug, player, opponent, own, opp, result, kind, counted, date, goals, assists, image, opponent_club)
    values (${id}, ${user.id}, ${c.slug}, ${c.player}, ${c.opponent}, ${c.own}, ${c.opp}, ${c.result}, ${c.kind}, ${c.counted}, ${c.date}, ${c.goals ?? null}, ${c.assists ?? null}, ${image ?? null}, ${oppClub})`;
  return json({ match: { id, ...c, image, createdAt: new Date(now).toISOString() } as SubmittedMatch }, 201);
}
