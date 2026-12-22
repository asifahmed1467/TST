// Email + password accounts. Passwords: scrypt hash. Session: HttpOnly cookie with an HMAC-signed token (no extra libraries).
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { ensureSchema, sql } from './_db.js';

export interface User { id: number; email: string; name: string; role: 'user' | 'admin'; playerSlug: string | null }
const COOKIE = 'tst_session';
const MAX_AGE = 30 * 86400;
const secret = () => process.env.AUTH_SECRET ?? '';

const scryptAsync = (pw: string, salt: Buffer) => new Promise<Buffer>((res, rej) => scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? rej(e) : res(k))));

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  return `s1$${salt.toString('base64')}$${(await scryptAsync(pw, salt)).toString('base64')}`;
}
export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [v, s, h] = stored.split('$');
  if (v !== 's1' || !s || !h) return false;
  const expect = Buffer.from(h, 'base64');
  const got = await scryptAsync(pw, Buffer.from(s, 'base64'));
  return expect.length === got.length && timingSafeEqual(expect, got);
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');
export function signToken(uid: number, now = Date.now()): string {
  const body = b64(JSON.stringify({ uid, iat: Math.floor(now / 1000), exp: Math.floor(now / 1000) + MAX_AGE }));
  return `${body}.${createHmac('sha256', secret()).update(body).digest('base64url')}`;
}
export function readSession(token: string, now = Date.now()): { uid: number; iat: number } | null {
  if (!secret()) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const want = createHmac('sha256', secret()).update(body).digest();
  const have = Buffer.from(sig, 'base64url');
  if (want.length !== have.length || !timingSafeEqual(want, have)) return null;
  try {
    const { uid, exp, iat } = JSON.parse(Buffer.from(body, 'base64url').toString()) as { uid: number; exp: number; iat?: number };
    return exp * 1000 > now && Number.isInteger(uid) ? { uid, iat: iat ?? 0 } : null;
  } catch { return null; }
}

export const readToken = (token: string, now = Date.now()): number | null => readSession(token, now)?.uid ?? null;

/** One-time links (verify email / reset password): the raw token goes in the email, only its hash is stored. */
export const newLinkToken = () => { const raw = randomBytes(32).toString('base64url'); return { raw, hash: hashLinkToken(raw) }; };
export const hashLinkToken = (raw: string) => createHash('sha256').update(raw).digest('hex');

export const sessionCookie = (uid: number) => `${COOKIE}=${signToken(uid)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE}`;
export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

export async function getUser(request: Request): Promise<User | null> {
  const m = /(?:^|;\s*)tst_session=([^;]+)/.exec(request.headers.get('cookie') ?? '');
  const s = m ? readSession(m[1]) : null;
  if (!s) return null;
  await ensureSchema();
  const rows = await sql`select id, email, name, role, player_slug, floor(extract(epoch from pw_changed_at))::bigint as pwc from users where id = ${s.uid}`;
  const r = rows[0];
  // A password change/reset signs out every older session.
  if (r && s.iat < Number(r.pwc)) return null;
  return r ? { id: r.id as number, email: r.email as string, name: r.name as string, role: r.role === 'admin' ? 'admin' : 'user', playerSlug: (r.player_slug as string | null) ?? null } : null;
}

export const publicUser = (u: User) => ({ id: u.id, name: u.name, role: u.role, playerSlug: u.playerSlug });

export const validEmail = (e: string) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e) && e.length <= 254;
export const validPassword = (p: string) => p.length >= 8 && p.length <= 100;
