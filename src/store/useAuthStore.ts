import { create } from 'zustand';

export interface AuthUser { id: number; name: string; role: 'user' | 'admin'; playerSlug: string | null }
interface Reply { user?: AuthUser | null; pending?: boolean; ok?: boolean; error?: string; needsVerify?: boolean }
interface S {
  user: AuthUser | null; ready: boolean; mailEnabled: boolean;
  refresh: () => Promise<void>;
  signup: (i: { name: string; email: string; password: string; playerSlug?: string; website?: string }) => Promise<{ pending: boolean }>;
  login: (i: { email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  verify: (token: string) => Promise<void>;
  resend: (email: string) => Promise<void>;
  forgot: (email: string) => Promise<void>;
  reset: (token: string, password: string) => Promise<void>;
  change: (currentPassword: string, newPassword: string) => Promise<void>;
}

export class AuthError extends Error { constructor(m: string, public needsVerify = false) { super(m); } }

async function call(body: unknown): Promise<Reply> {
  const r = await fetch('/api/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const d = (await r.json().catch(() => ({}))) as Reply;
  if (!r.ok) throw new AuthError(d.error ?? 'Something went wrong. Try again.', !!d.needsVerify);
  return d;
}

export const useAuthStore = create<S>((set) => ({
  user: null, ready: false, mailEnabled: false,
  refresh: async () => {
    try { const d = (await (await fetch('/api/auth')).json()) as { user: AuthUser | null; mailEnabled?: boolean }; set({ user: d.user, ready: true, mailEnabled: !!d.mailEnabled }); }
    catch { set({ ready: true }); }
  },
  signup: async (i) => { const d = await call({ action: 'signup', ...i }); if (d.user) set({ user: d.user }); return { pending: !!d.pending }; },
  login: async (i) => { const d = await call({ action: 'login', ...i }); set({ user: d.user ?? null }); },
  logout: async () => { await call({ action: 'logout' }).catch(() => null); set({ user: null }); },
  verify: async (token) => { const d = await call({ action: 'verify', token }); set({ user: d.user ?? null }); },
  resend: async (email) => { await call({ action: 'resend', email }); },
  forgot: async (email) => { await call({ action: 'forgot', email }); },
  reset: async (token, password) => { const d = await call({ action: 'reset', token, password }); set({ user: d.user ?? null }); },
  change: async (currentPassword, newPassword) => { await call({ action: 'change', currentPassword, newPassword }); },
}));
