// Admin-editable squad. The code's roster is the base; rows here override fields, hide players, or add new ones.
// GET (public) lists the edits. PUT/DELETE/POST are admin only.
import { put } from '@vercel/blob';
import { getUser } from './_auth.js';
import { ensureSchema, sql } from './_db.js';
import { cleanPatch, completeNewPlayer, makeSlug, slugOk } from './_playerCore.js';

const json = (data: unknown, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': cache } });

async function admin(request: Request) {
  const u = await getUser(request).catch(() => null);
  return u?.role === 'admin' ? u : null;
}

export async function GET() {
  try {
    await ensureSchema();
    const rows = await sql`select slug, data, hidden, is_new from player_edits order by slug`;
    return json({ edits: rows.map((r) => ({ slug: r.slug, data: r.data, hidden: r.hidden, isNew: r.is_new })) }, 200, 'public, s-maxage=5, stale-while-revalidate=30');
  } catch (e) {
    console.error('players GET', e);
    return json({ edits: [] });
  }
}

/** Save edits for one player. Body: { slug, data, hidden?, isNew? } */
export async function PUT(request: Request) {
  if (!(await admin(request))) return json({ error: 'Admin only.' }, 403);
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const isNew = Boolean(body.isNew);
  const slug = isNew ? makeSlug(String((body.data as Record<string, unknown> | undefined)?.name ?? '')) : String(body.slug ?? '');
  if (!slugOk(slug)) return json({ error: 'Invalid player.' }, 400);
  const cleaned = cleanPatch((body.data ?? {}) as Record<string, unknown>);
  if (!cleaned.ok) return json({ error: cleaned.error }, 400);
  let data = cleaned.value;
  await ensureSchema();
  if (isNew) {
    const exists = await sql`select 1 from player_edits where slug = ${slug}`;
    if (exists.length) return json({ error: 'A player with this name already exists.' }, 409);
    const c = completeNewPlayer(slug, data);
    if (!c.ok) return json({ error: c.error }, 400);
    data = c.value;
  }
  await sql`insert into player_edits (slug, data, hidden, is_new) values (${slug}, ${JSON.stringify(data)}::jsonb, ${Boolean(body.hidden)}, ${isNew})
    on conflict (slug) do update set data = ${JSON.stringify(data)}::jsonb, hidden = ${Boolean(body.hidden)}, updated_at = now()`;
  return json({ ok: true, slug });
}

/** Revert a player to the built-in data (or remove an added player). */
export async function DELETE(request: Request) {
  if (!(await admin(request))) return json({ error: 'Admin only.' }, 403);
  const slug = new URL(request.url).searchParams.get('slug') ?? '';
  if (!slugOk(slug)) return json({ error: 'Invalid player.' }, 400);
  await ensureSchema();
  await sql`delete from player_edits where slug = ${slug}`;
  return json({ ok: true });
}

/** Photo upload. Body: { image: dataURL (jpeg/png/webp) } -> { url } */
export async function POST(request: Request) {
  if (!(await admin(request))) return json({ error: 'Admin only.' }, 403);
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.image ?? ''));
  if (!m) return json({ error: 'Photo must be a JPG, PNG or WebP.' }, 400);
  const bytes = Buffer.from(m[2], 'base64');
  if (bytes.length > 2_000_000) return json({ error: 'Photo is too large (max 2 MB).' }, 413);
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const up = await put(`players/${Date.now().toString(36)}.${ext}`, bytes, { access: 'public', contentType: `image/${m[1]}`, addRandomSuffix: true });
  return json({ url: up.url });
}
