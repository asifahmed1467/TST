import { beforeAll, describe, expect, it } from 'vitest';

beforeAll(() => { process.env.AUTH_SECRET = 'test-secret-test-secret-test-secret'; });

describe('session + link tokens', () => {
  it('signs and reads a session, rejects tampering and expiry', async () => {
    const { signToken, readSession } = await import('../api/_auth');
    const now = Date.UTC(2026, 11, 22);
    const t = signToken(7, now);
    expect(readSession(t, now + 1000)).toEqual({ uid: 7, iat: Math.floor(now / 1000) });
    expect(readSession(t.slice(0, -2) + 'xx', now)).toBeNull();
    expect(readSession(t, now + 31 * 86400_000)).toBeNull();
    expect(readSession('nonsense', now)).toBeNull();
  });
  it('hashes passwords with a salt and verifies them', async () => {
    const { hashPassword, verifyPassword } = await import('../api/_auth');
    const a = await hashPassword('correct horse'), b = await hashPassword('correct horse');
    expect(a).not.toBe(b);
    expect(await verifyPassword('correct horse', a)).toBe(true);
    expect(await verifyPassword('wrong', a)).toBe(false);
  });
  it('link tokens are random and only their hash is comparable', async () => {
    const { newLinkToken, hashLinkToken } = await import('../api/_auth');
    const x = newLinkToken(), y = newLinkToken();
    expect(x.raw).not.toBe(y.raw);
    expect(hashLinkToken(x.raw)).toBe(x.hash);
    expect(x.hash).not.toContain(x.raw);
  });
});
