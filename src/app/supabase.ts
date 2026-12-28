import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { secureStorage } from './secureStorage';
import { createMockSupabase } from './mockSupabase';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** True when the build has Supabase keys. Without them the app runs as the plain public site. */
const MOCK = import.meta.env.VITE_MOCK_BACKEND === '1'; // test builds only, see mockSupabase.ts
export const supabaseConfigured = MOCK || Boolean(url && anon);

export const supabase: SupabaseClient | null = MOCK
  ? createMockSupabase()
  : supabaseConfigured
  ? createClient(url as string, anon as string, {
      auth: { storage: secureStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
  : null;

export type Role = 'pending' | 'member' | 'admin';
export interface Profile { id: string; email: string; display_name: string | null; role: Role; player_slug: string | null; is_other: boolean }
