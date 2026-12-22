// Account endpoint. GET = who am I.
// POST {action}: signup | login | logout | verify | resend | forgot | reset | change
// Email verification + password reset use one-time links sent through Gmail SMTP (see _mail.ts).
// If SMTP is not configured yet, signup works without verification and "forgot password" says it is unavailable.
import { clearCookie, getUser, hashLinkToken, hashPassword, newLinkToken, publicUser, sessionCookie, validEmail, validPassword, verifyPassword } from './_auth.js';
import { ensureSchema, sql } from './_db.js';
import { emailTemplate, mailEnabled, sendMail, siteUrl } from './_mail.js';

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

type UserRow = { id: number; email: string; name: string; role: string; player_slug: string | null };
const userOut = (r: UserRow) => ({ id: r.id, name: r.name, role: r.role === 'admin' ? 'admin' : 'user', playerSlug: r.player_slug ?? null });

/** Creates a one-time link token (max 5 per user per hour so nobody can use us to spam an inbox). */
async function issueToken(userId: number, kind: 'verify' | 'reset', ttlMinutes: number): Promise<string | null> {
  const recent = await sql`select count(*)::int as n from auth_tokens where user_id = ${userId} and kind = ${kind} and created_at > now() - interval '1 hour'`;
  if ((recent[0].n as number) >= 5) return null;
  const t = newLinkToken();
  await sql`insert into auth_tokens (user_id, kind, token_hash, expires_at) values (${userId}, ${kind}, ${t.hash}, now() + make_interval(mins => ${ttlMinutes}))`;
  return t.raw;
}

async function sendVerify(userId: number, email: string, name: string): Promise<boolean> {
  const raw = await issueToken(userId, 'verify', 24 * 60);
  if (!raw) return false;
  await sendMail(email, 'Confirm your email', emailTemplate({
    heading: `Welcome, ${name}!`, body: 'Tap the button to confirm your email and activate your account. The link works for 24 hours.',
    button: 'Confirm email', url: `${siteUrl()}/verify?token=${raw}`, footer: 'If you did not create this account, you can ignore this email.',
  }));
  return true;
}

/** Consumes a link token and returns the user id, or null if invalid/expired/used. */
async function consumeToken(raw: string, kind: 'verify' | 'reset'): Promise<number | null> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(raw)) return null;
  const rows = await sql`update auth_tokens set used = true where token_hash = ${hashLinkToken(raw)} and kind = ${kind} and used = false and expires_at > now() returning user_id`;
  return rows[0] ? (rows[0].user_id as number) : null;
}

export async function GET(request: Request) {
  try {
    const u = await getUser(request);
    return json({ user: u ? publicUser(u) : null, mailEnabled: mailEnabled() });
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
    const mail = mailEnabled();

    if (action === 'signup') {
      if (limited(`su:${ip}`, 5, 3600_000)) return json({ error: 'Too many sign-ups from this network. Try later.' }, 429);
      if (body.website) return json({ ok: true });
      const name = clean(body.name, 40);
      const slug = clean(body.playerSlug, 60);
      if (name.length < 2) return json({ error: 'Enter your name.' }, 400);
      if (!validEmail(email)) return json({ error: 'Enter a valid email.' }, 400);
      if (!validPassword(password)) return json({ error: 'Password must be 8 to 100 characters.' }, 400);
      if (slug && !/^[a-z0-9-]{2,60}$/.test(slug)) return json({ error: 'Invalid player.' }, 400);
      if (slug) {
        const taken = await sql`select 1 from users where player_slug = ${slug} and email_verified limit 1`;
        if (taken.length) return json({ error: 'That player already has an account. Ask an admin if it is yours.' }, 409);
      }
      const dup = await sql`select id, email_verified from users where email = ${email}`;
      if (dup.length) {
        // An unverified, abandoned sign-up can be retried: resend the link instead of locking the email out.
        if (mail && !dup[0].email_verified) {
          await sendVerify(dup[0].id as number, email, name).catch(() => false);
          return json({ pending: true, email }, 202);
        }
        return json({ error: 'An account with this email already exists. Log in instead.' }, 409);
      }
      const rows = await sql`insert into users (email, name, pass_hash, player_slug, email_verified) values (${email}, ${name}, ${await hashPassword(password)}, ${slug || null}, ${!mail}) returning id, name, role, player_slug`;
      const r = rows[0] as UserRow;
      if (!mail) return json({ user: userOut(r) }, 201, sessionCookie(r.id));
      try { await sendVerify(r.id, email, name); }
      catch (e) {
        console.error('verify mail failed', e);
        await sql`delete from users where id = ${r.id}`;
        return json({ error: 'We could not send the confirmation email. Check the address and try again.' }, 502);
      }
      return json({ pending: true, email }, 201);
    }

    if (action === 'login') {
      if (limited(`li:${ip}`, 10, 600_000) || limited(`le:${email}`, 8, 600_000)) return json({ error: 'Too many attempts. Wait a few minutes.' }, 429);
      const rows = await sql`select id, name, role, player_slug, pass_hash, email_verified from users where email = ${email}`;
      const r = rows[0];
      // Same message for unknown email and wrong password.
      if (!r || !(await verifyPassword(password, r.pass_hash as string))) return json({ error: 'Wrong email or password.' }, 401);
      if (mail && !r.email_verified) return json({ error: 'Please confirm your email first. We sent you a link.', needsVerify: true }, 403);
      return json({ user: userOut(r as UserRow) }, 200, sessionCookie(r.id as number));
    }

    if (action === 'verify') {
      const uid = await consumeToken(String(body.token ?? ''), 'verify');
      if (!uid) return json({ error: 'This link is invalid or has expired. Request a new one.' }, 400);
      const rows = await sql`update users set email_verified = true where id = ${uid} returning id, name, role, player_slug`;
      return json({ user: userOut(rows[0] as UserRow) }, 200, sessionCookie(uid));
    }

    if (action === 'resend') {
      if (!mail) return json({ error: 'Email is not set up yet.' }, 503);
      if (limited(`rs:${ip}`, 5, 3600_000)) return json({ error: 'Too many requests. Try later.' }, 429);
      const rows = await sql`select id, name, email_verified from users where email = ${email}`;
      if (rows[0] && !rows[0].email_verified) await sendVerify(rows[0].id as number, email, rows[0].name as string).catch((e) => console.error('resend failed', e));
      return json({ ok: true }); // same answer whether or not the email exists
    }

    if (action === 'forgot') {
      if (!mail) return json({ error: 'Password reset by email is not available yet. Ask the club admin.' }, 503);
      if (limited(`fp:${ip}`, 5, 3600_000)) return json({ error: 'Too many requests. Try later.' }, 429);
      const rows = await sql`select id, name from users where email = ${email}`;
      if (rows[0]) {
        try {
          const raw = await issueToken(rows[0].id as number, 'reset', 60);
          if (raw) await sendMail(email, 'Reset your password', emailTemplate({
            heading: 'Reset your password', body: `Hi ${rows[0].name as string}, tap the button to choose a new password. The link works for 1 hour.`,
            button: 'Choose new password', url: `${siteUrl()}/reset?token=${raw}`, footer: 'If you did not ask for this, ignore this email. Your password stays the same.',
          }));
        } catch (e) { console.error('reset mail failed', e); }
      }
      return json({ ok: true }); // never reveals whether an account exists
    }

    if (action === 'reset') {
      if (!validPassword(password)) return json({ error: 'Password must be 8 to 100 characters.' }, 400);
      const uid = await consumeToken(String(body.token ?? ''), 'reset');
      if (!uid) return json({ error: 'This link is invalid or has expired. Request a new one.' }, 400);
      // Receiving the email proves the inbox, so the account is verified too. Older sessions stop working.
      const rows = await sql`update users set pass_hash = ${await hashPassword(password)}, pw_changed_at = now(), email_verified = true where id = ${uid} returning id, name, role, player_slug`;
      await sql`update auth_tokens set used = true where user_id = ${uid} and kind = 'reset'`;
      return json({ user: userOut(rows[0] as UserRow) }, 200, sessionCookie(uid));
    }

    if (action === 'change') {
      const me = await getUser(request);
      if (!me) return json({ error: 'Log in first.' }, 401);
      if (limited(`ch:${me.id}`, 8, 600_000)) return json({ error: 'Too many attempts. Wait a few minutes.' }, 429);
      const next = String(body.newPassword ?? '');
      if (!validPassword(next)) return json({ error: 'New password must be 8 to 100 characters.' }, 400);
      const rows = await sql`select pass_hash from users where id = ${me.id}`;
      if (!rows[0] || !(await verifyPassword(String(body.currentPassword ?? ''), rows[0].pass_hash as string))) return json({ error: 'Current password is wrong.' }, 401);
      await sql`update users set pass_hash = ${await hashPassword(next)}, pw_changed_at = now() where id = ${me.id}`;
      return json({ ok: true }, 200, sessionCookie(me.id)); // keep this device signed in with a fresh session
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    console.error('auth POST', e);
    return json({ error: 'Something went wrong. Try again.' }, 500);
  }
}
