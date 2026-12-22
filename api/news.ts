// Fun "pack news" feed. GET lists latest posts; POST adds one (name, coins, player, optional picture).
// Storage: public Vercel Blob store — one small JSON per post under news/, pictures under news-img/.
import { list, put } from '@vercel/blob';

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
    const { blobs } = await list({ prefix: 'news/', limit: 100 });
    const latest = blobs.sort((a, b) => (a.pathname < b.pathname ? -1 : 1)).slice(0, 30); // newest first (inverted timestamp)
    const posts = (await Promise.all(latest.map((b) => fetch(b.url).then((r) => r.json()).catch(() => null)))).filter(Boolean);
    return json({ posts }, 200, 'public, s-maxage=5, stale-while-revalidate=30');
  } catch (e) {
    console.error('news GET failed', e);
    return json({ error: 'Could not load news' }, 500);
  }
}

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'x';
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 4) return json({ error: 'Slow down — try again in a minute.' }, 429);
  hits.set(ip, [...recent, now]);

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  if (body.website) return json({ ok: true }); // honeypot

  const name = clean(body.name, 40), player = clean(body.player, 40), message = clean(body.message, 140);
  const coins = Math.floor(Number(body.coins));
  if (!name || !player) return json({ error: 'Name and player name are required.' }, 400);
  if (!Number.isFinite(coins) || coins < 0 || coins > 100_000_000) return json({ error: 'Coins must be a number.' }, 400);

  // Fair play: each name can post at most 2 times per (Dhaka) day.
  const day = (d: Date) => new Date(d.getTime() + 6 * 3600_000).toISOString().slice(0, 10);
  const who = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  try {
    const { blobs } = await list({ prefix: 'news/', limit: 200 });
    const todays = (await Promise.all(blobs.slice(0, 60).map((b) => fetch(b.url).then((r) => r.json()).catch(() => null)))) as ({ name?: string; createdAt?: string } | null)[];
    const count = todays.filter((p) => p?.name && p.createdAt && day(new Date(p.createdAt)) === day(new Date(now)) && p.name.toLowerCase().replace(/[^a-z0-9]/g, '') === who).length;
    if (count >= 2) return json({ error: `${name} has already posted 2 times today. Come back tomorrow!` }, 429);
  } catch (e) { console.error('daily limit check failed', e); }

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
  const post = { id, name, player, coins, message: message || undefined, headline, image, createdAt: new Date(now).toISOString() };
  const key = String(9_999_999_999_999 - now).padStart(13, '0'); // newest sorts first
  await put(`news/${key}-${id}.json`, JSON.stringify(post), { access: 'public', contentType: 'application/json', addRandomSuffix: false });
  return json({ post }, 201);
}
