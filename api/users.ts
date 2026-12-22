// Admin only: list accounts and link each one to a squad player (that link decides whose stats they may add).
import { sql, ensureSchema } from './_db.js';
import { getUser } from './_auth.js';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function admin(request: Request) {
  const u = await getUser(request).catch(() => null);
  return u?.role === 'admin' ? u : null;
}

export async function GET(request: Request) {
  if (!(await admin(request))) return json({ error: 'Admins only.' }, 403);
  await ensureSchema();
  const rows = await sql`select id, email, name, role, player_slug, email_verified, created_at from users order by created_at desc limit 500`;
  return json({ users: rows.map((r) => ({ id: r.id, email: r.email, name: r.name, role: r.role, playerSlug: r.player_slug ?? null, verified: !!r.email_verified, createdAt: r.created_at })) });
}

export async function PUT(request: Request) {
  const me = await admin(request);
  if (!me) return json({ error: 'Admins only.' }, 403);
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const id = Number(body.id);
  const slug = String(body.playerSlug ?? '').trim();
  if (!Number.isInteger(id)) return json({ error: 'Bad user.' }, 400);
  if (slug && !/^[a-z0-9-]{2,60}$/.test(slug)) return json({ error: 'Invalid player.' }, 400);
  await ensureSchema();
  if (slug) {
    const taken = await sql`select 1 from users where player_slug = ${slug} and id <> ${id} limit 1`;
    if (taken.length) return json({ error: 'Another account is already linked to that player.' }, 409);
  }
  const rows = await sql`update users set player_slug = ${slug || null} where id = ${id} returning id`;
  return rows.length ? json({ ok: true }) : json({ error: 'No such user.' }, 404);
}

export async function DELETE(request: Request) {
  const me = await admin(request);
  if (!me) return json({ error: 'Admins only.' }, 403);
  const id = Number(new URL(request.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id === me.id) return json({ error: 'You cannot delete that account.' }, 400);
  await ensureSchema();
  await sql`delete from users where id = ${id} and role <> 'admin'`;
  return json({ ok: true });
}
