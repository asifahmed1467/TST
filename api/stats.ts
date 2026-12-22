// Screenshot-submitted match results. GET lists them; POST adds one (already read + checked by the player in the browser).
// Storage: Vercel Blob — one JSON per match under stats/, optional screenshot under stats-img/.
import { list, put } from '@vercel/blob';
import { dedupKey, dhakaDay, validateSubmission, type SubmittedMatch } from './_statsCore';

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

async function readAll(limit: number): Promise<SubmittedMatch[]> {
  const { blobs } = await list({ prefix: 'stats/', limit });
  const rows = await Promise.all(blobs.map((b) => fetch(b.url).then((r) => r.json()).catch(() => null)));
  return rows.filter(Boolean) as SubmittedMatch[];
}

export async function GET() {
  try {
    return json({ matches: await readAll(1000) }, 200, 'public, s-maxage=10, stale-while-revalidate=60');
  } catch (e) {
    console.error('stats GET failed', e);
    return json({ error: 'Could not load stats' }, 500);
  }
}

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'x';
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 6) return json({ error: 'Slow down. Try again in a minute.' }, 429);
  hits.set(ip, [...recent, now]);

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  if (body.website) return json({ ok: true }); // honeypot

  const v = validateSubmission(body, new Date(now));
  if (!v.ok) return json({ error: v.error }, 400);

  try {
    const all = await readAll(1000);
    const today = dhakaDay(new Date(now));
    if (all.filter((m) => m.slug === v.value.slug && dhakaDay(new Date(m.createdAt)) === today).length >= PER_PLAYER_PER_DAY)
      return json({ error: `${v.value.player} already added ${PER_PLAYER_PER_DAY} matches today. Come back tomorrow.` }, 429);
    const key = dedupKey(v.value);
    if (all.some((m) => dedupKey(m) === key)) return json({ error: 'This match was already added.' }, 409);
  } catch (e) { console.error('stats checks failed', e); }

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

  const match: SubmittedMatch = { id, ...v.value, image, createdAt: new Date(now).toISOString() };
  const key = String(9_999_999_999_999 - now).padStart(13, '0');
  await put(`stats/${key}-${id}.json`, JSON.stringify(match), { access: 'public', contentType: 'application/json', addRandomSuffix: false });
  return json({ match }, 201);
}
