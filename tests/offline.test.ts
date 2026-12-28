import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
const events: string[] = [];
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k), get length() { return store.size; }, key: (i: number) => [...store.keys()][i] ?? null,
  clear: () => store.clear(),
});
vi.stubGlobal('window', { dispatchEvent: (e: { type: string }) => { events.push(e.type); return true; } });
vi.stubGlobal('Event', class { constructor(public type: string) {} });
vi.stubGlobal('navigator', { onLine: true });

const addMatch = vi.fn();
vi.mock('../src/app/supabase', () => ({ supabase: {} }));
vi.mock('../src/friendly/api', () => ({ addMatch: (...a: unknown[]) => addMatch(...a) }));

const { enqueue, flushQueue, queueSize, cached } = await import('../src/friendly/offline');
const m = { player_slug: 'asif', match_date: '2026-12-20', opponent: 'X', opponent_slug: null, result: 'W' as const, goals_for: 2, goals_against: 1, player_goals: 1, player_assists: 0 };

beforeEach(() => { store.clear(); addMatch.mockReset(); });

describe('offline queue', () => {
  it('keeps matches until they are sent, then empties', async () => {
    enqueue('u1', m); enqueue('u1', m);
    expect(queueSize()).toBe(2);
    addMatch.mockResolvedValue('ok');
    expect(await flushQueue('u1')).toBe(2);
    expect(queueSize()).toBe(0);
  });
  it('sends with the stored id so a retry cannot create a duplicate', async () => {
    const id = enqueue('u1', m);
    addMatch.mockResolvedValue('ok');
    await flushQueue('u1');
    expect(addMatch).toHaveBeenCalledWith(expect.anything(), 'u1', id);
  });
  it('stops and keeps everything when the network is down', async () => {
    enqueue('u1', m); enqueue('u1', m);
    addMatch.mockRejectedValue(new Error('Failed to fetch'));
    expect(await flushQueue('u1')).toBe(0);
    expect(queueSize()).toBe(2);
  });
  it('treats "already saved" (23505) as sent and drops a permanently rejected entry', async () => {
    enqueue('u1', m); enqueue('u1', m);
    addMatch.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: '23505' })).mockRejectedValueOnce(Object.assign(new Error('bad'), { code: '42501' }));
    expect(await flushQueue('u1')).toBe(1);
    expect(queueSize()).toBe(0);
  });
  it('never sends another account\'s entries', async () => {
    enqueue('u1', m);
    expect(await flushQueue('u2')).toBe(0);
    expect(addMatch).not.toHaveBeenCalled();
    expect(queueSize()).toBe(1);
  });
});

describe('read cache', () => {
  it('returns the last good answer when offline, but rethrows real errors', async () => {
    expect(await cached('k', async () => [1, 2])).toEqual([1, 2]);
    expect(await cached('k', async () => { throw new Error('Failed to fetch'); })).toEqual([1, 2]);
    await expect(cached('k', async () => { throw new Error('permission denied'); })).rejects.toThrow('permission denied');
  });
});
