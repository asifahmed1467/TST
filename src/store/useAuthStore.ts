import { create } from 'zustand';

export interface AuthUser { id: number; name: string; role: 'user' | 'admin'; playerSlug: string | null }
interface S {
  user: AuthUser | null; ready: boolean;
  refresh: () => Promise<void>;
  signup: (i: { name: string; email: string; password: string; playerSlug?: string; website?: string }) => Promise<void>;
  login: (i: { email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
}

async function call(body: unknown): Promise<AuthUser | null> {
  const r = await fetch('/api/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const d = (await r.json().catch(() => ({}))) as { user?: AuthUser; error?: string };
  if (!r.ok) throw new Error(d.error ?? 'Something went wrong. Try again.');
  return d.user ?? null;
}

export const useAuthStore = create<S>((set) => ({
  user: null, ready: false,
  refresh: async () => {
    try { const r = await fetch('/api/auth'); set({ user: ((await r.json()) as { user: AuthUser | null }).user, ready: true }); }
    catch { set({ ready: true }); }
  },
  signup: async (i) => set({ user: await call({ action: 'signup', ...i }) }),
  login: async (i) => set({ user: await call({ action: 'login', ...i }) }),
  logout: async () => { await call({ action: 'logout' }).catch(() => null); set({ user: null }); },
}));
