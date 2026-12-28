import { supabase } from '@/app/supabase';
import { addMatch, type NewMatch } from './api';

/** Matches saved while offline. Each has its own id, so sending one twice can never create two rows. */
interface Queued { id: string; userId: string; match: NewMatch }
const KEY = 'tst.queue.v1';
const CACHE = 'tst.cache.v1:';

function read(): Queued[] { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Queued[]; } catch { return []; } }
function write(q: Queued[]) { try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* storage full */ } window.dispatchEvent(new Event('tst-queue')); }

export const queueSize = () => read().length;

export function isNetworkError(e: unknown): boolean {
  const m = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  return /failed to fetch|network|load failed|offline|timeout/i.test(m) || (typeof navigator !== 'undefined' && !navigator.onLine);
}

export function enqueue(userId: string, match: NewMatch): string {
  const id = crypto.randomUUID();
  write([...read(), { id, userId, match: { ...match, screenshot_path: null } }]);
  return id;
}

let flushing = false;
/** Send everything that was waiting. Stops at the first network failure; drops entries the server rejects for good. */
export async function flushQueue(currentUserId: string): Promise<number> {
  if (flushing || !supabase) return 0;
  flushing = true; let sent = 0;
  try {
    for (const item of read()) {
      if (item.userId !== currentUserId) continue;
      try {
        await addMatch(item.match, item.userId, item.id);
      } catch (e) {
        if (isNetworkError(e)) break;
        const code = (e as { code?: string }).code;
        if (code !== '23505') { write(read().filter((x) => x.id !== item.id)); continue; } // 23505 = already saved earlier
      }
      write(read().filter((x) => x.id !== item.id)); sent++;
    }
  } finally { flushing = false; }
  return sent;
}

/** Network first, remember the answer; when offline, give back the last saved answer. */
export async function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  try {
    const v = await fn();
    try { localStorage.setItem(CACHE + key, JSON.stringify(v)); } catch { /* storage full */ }
    return v;
  } catch (e) {
    if (isNetworkError(e)) {
      try { const raw = localStorage.getItem(CACHE + key); if (raw) return JSON.parse(raw) as T; } catch { /* corrupt */ }
    }
    throw e;
  }
}
export function clearOfflineData() {
  try { Object.keys(localStorage).filter((k) => k.startsWith(CACHE) || k === KEY).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
}
