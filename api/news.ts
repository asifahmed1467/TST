// Fun "pack news" feed. GET lists latest posts; POST adds one (name, coins, player, optional picture).
// Storage: Neon Postgres (posts) + Vercel Blob (pictures). Posting needs an account; each account can post 2 times per (Dhaka) day.
import { put } from '@vercel/blob';
import { getUser } from './_auth.js';
import { ensureSchema, sql } from './_db.js';

const MAX_IMG = 1_500_000; // bytes after decode
const hits = new Map<string, number[]>(); // best-effort per-instance rate limit

const HEADLINES = [
  (n: string, p: string, c: string) => `${n} got ${p} today for ${c} coins. Congratulations! 🎉`,
  (n: string, p: string, c: string) => `${n} just pulled ${p} for ${c} coins — pure aura! 🔥`,
  (n: string, p: string, c: string) => `Big pull! ${n} signed ${p} for ${c} coins. Well done! 👏`,
  (n: string, p: string, c: string) => `${p} joins ${n}'s squad for ${c} coins. Legend behaviour! ⚡`,
];

const json = (data: unknown, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': cache } });

// eslint-disable-next-line no-control-regex
const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function sniff(b: Uint8Array): { ext: string; type: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', type: 'image/jpeg' };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: 'png', type: 'image/png' };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return { ext: 'webp', type: 'image/webp' };
  return null;
}

export async function GET() {
  try {
    await ensureSchema();
    const rows = await sql`select id, name, player, coins, message, headline, image, created_at from news order by created_at desc limit 30`;
    const posts = rows.map((r) => ({ id: r.id, name: r.name, player: r.player, coins: Number(r.coins), message: r.message ?? undefined, headline: r.headline, image: r.image ?? undefined, createdAt: new Date(r.created_at as string).toISOString() }));
    return json({ posts }, 200, 'public, s-maxage=5, stale-while-revalidate=30');
  } catch (e) {
    console.error('news GET failed', e);
    return json({ error: 'Could not load news' }, 500);
  }
}

export async function DELETE(request: Request) {
  const user = await getUser(request).catch(() => null);
  if (!user) return json({ error: 'Log in first.' }, 401);
  const id = new URL(request.url).searchParams.get('id') ?? '';
  const rows = user.role === 'admin'
    ? await sql`delete from news where id = ${id} returning id`
    : await sql`delete from news where id = ${id} and user_id = ${user.id} returning id`;
  return rows.length ? json({ ok: true }) : json({ error: 'Not found or not yours.' }, 404);
}

export async function POST(request: Request) {
  const user = await getUser(request).catch(() => null);
  if (!user) return json({ error: 'Log in to post news.' }, 401);

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'x';
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 4) return json({ error: 'Slow down. Try again in a minute.' }, 429);
  hits.set(ip, [...recent, now]);

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  if (body.website) return json({ ok: true }); // honeypot

  const name = user.name, player = clean(body.player, 40), message = clean(body.message, 140);
  const coins = Math.floor(Number(body.coins));
  if (!player) return json({ error: 'Player name is required.' }, 400);
  if (!Number.isFinite(coins) || coins < 0 || coins > 100_000_000) return json({ error: 'Coins must be a number.' }, 400);

  await ensureSchema();
  const today = await sql`select count(*)::int as n from news where user_id = ${user.id} and (created_at at time zone 'Asia/Dhaka')::date = (now() at time zone 'Asia/Dhaka')::date`;
  if ((today[0].n as number) >= 2) return json({ error: `You have already posted 2 times today. Come back tomorrow!` }, 429);

  let image: string | undefined;
  const dataUrl = typeof body.image === 'string' ? body.image : '';
  const id = `${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  if (dataUrl) {
    const m = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!m) return json({ error: 'Picture must be a JPG, PNG or WebP.' }, 400);
    const bytes = Buffer.from(m[1], 'base64');
    if (bytes.length > MAX_IMG) return json({ error: 'Picture is too large (max 1.5 MB).' }, 413);
    const kind = sniff(bytes);
    if (!kind) return json({ error: 'Picture must be a JPG, PNG or WebP.' }, 400);
    const up = await put(`news-img/${id}.${kind.ext}`, bytes, { access: 'public', contentType: kind.type, addRandomSuffix: false });
    image = up.url;
  }

  const headline = HEADLINES[Math.floor(Math.random() * HEADLINES.length)](name, player, coins.toLocaleString('en-US'));
  await sql`insert into news (id, user_id, name, player, coins, message, headline, image) values (${id}, ${user.id}, ${name}, ${player}, ${coins}, ${message || null}, ${headline}, ${image ?? null})`;
  return json({ post: { id, name, player, coins, message: message || undefined, headline, image, createdAt: new Date(now).toISOString() } }, 201);
}
