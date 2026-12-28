import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, type Profile } from '../supabase';
import { clearOfflineData } from '@/friendly/offline';

interface AuthState {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!supabase);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const load = useCallback(async (s: Session | null) => {
    if (!supabase || !s) { setProfile(null); return; }
    const key = `tst.profile.${s.user.id}`;
    const { data, error } = await supabase.from('profiles').select('id,email,display_name,role,player_slug,is_other').eq('id', s.user.id).maybeSingle();
    if (error) { // offline: fall back to the last profile this phone saw (the server still enforces every permission)
      try { const raw = localStorage.getItem(key); if (raw) setProfile(JSON.parse(raw) as Profile); } catch { /* none saved */ }
      return;
    }
    if (data) { try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* full */ } }
    setProfile((data as Profile | null) ?? null);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setSession(data.session);
      await load(data.session);
      if (alive) setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      // defer: never call supabase inside the auth callback itself
      setTimeout(() => { void load(s); }, 0);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [load]);

  const value = useMemo<AuthState>(() => ({
    ready, session, profile,
    refreshProfile: () => load(session),
    signOut: async () => { await supabase?.auth.signOut(); clearOfflineData(); try { Object.keys(localStorage).filter((k) => k.startsWith('tst.profile.')).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ } setProfile(null); },
  }), [ready, session, profile, load]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
