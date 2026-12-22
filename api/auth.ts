// Account endpoint. GET = who am I. POST {action: signup | login | logout}.
import { clearCookie, getUser, hashPassword, publicUser, sessionCookie, validEmail, validPassword, verifyPassword } from './_auth.js';
import { ensureSchema, sql } from './_db.js';

// eslint-disable-next-line no-control-regex
const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const json = (data: unknown, status = 200, cookie?: string) => {
  const h = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' });
  if (cookie) h.append('set-cookie', cookie);
  return new Response(JSON.stringify(data), { status, headers: h });
};

const tries = new Map<string, number[]>();
const limited = (key: string, max: number, windowMs: number) => {
  const now = Date.now();
  const recent = (tries.get(key) ?? []).filter((t) => now - t < windowMs);
  tries.set(key, [...recent, now]);
  return recent.length >= max;
};

export async function GET(request: Request) {
  try {
    const u = await getUser(request);
    return json({ user: u ? publicUser(u) : null });
  } catch (e) { console.error('auth GET', e); return json({ user: null }); }
}

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'x';
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: 'Invalid request' }, 400); }
  const action = body.action;

  if (action === 'logout') return json({ ok: true }, 200, clearCookie());

  try {
    await ensureSchema();
    const email = clean(body.email, 254).toLowerCase();
    const password = String(body.password ?? '');

    if (action === 'signup') {
      if (limited(`su:${ip}`, 5, 3600_000)) return json({ error: 'Too many sign-ups from this network. Try later.' }, 429);
      if (body.website) return json({ ok: true });
      const name = clean(body.name, 40);
      const slug = clean(body.playerSlug, 60);
      if (name.length < 2) return json({ error: 'Enter your name.' }, 400);
      if (!validEmail(email)) return json({ error: 'Enter a valid email.' }, 400);
      if (!validPassword(password)) return json({ error: 'Password must be 8 to 100 characters.' }, 400);
      if (slug && !/^[a-z0-9-]{2,60}$/.test(slug)) return json({ error: 'Invalid player.' }, 400);
      const dup = await sql`select 1 from users where email = ${email}`;
      if (dup.length) return json({ error: 'An account with this email already exists. Log in instead.' }, 409);
      const rows = await sql`insert into users (email, name, pass_hash, player_slug) values (${email}, ${name}, ${await hashPassword(password)}, ${slug || null}) returning id, name, role, player_slug`;
      const r = rows[0];
      return json({ user: { id: r.id, name: r.name, role: 'user', playerSlug: r.player_slug ?? null } }, 201, sessionCookie(r.id as number));
    }

    if (action === 'login') {
      if (limited(`li:${ip}`, 10, 600_000) || limited(`le:${email}`, 8, 600_000)) return json({ error: 'Too many attempts. Wait a few minutes.' }, 429);
      const rows = await sql`select id, name, role, player_slug, pass_hash from users where email = ${email}`;
      const r = rows[0];
      // Same message for unknown email and wrong password.
      if (!r || !(await verifyPassword(password, r.pass_hash as string))) return json({ error: 'Wrong email or password.' }, 401);
      return json({ user: { id: r.id, name: r.name, role: r.role === 'admin' ? 'admin' : 'user', playerSlug: r.player_slug ?? null } }, 200, sessionCookie(r.id as number));
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    console.error('auth POST', e);
    return json({ error: 'Something went wrong. Try again.' }, 500);
  }
}
