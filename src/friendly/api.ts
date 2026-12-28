import { supabase } from '@/app/supabase';
import type { Result } from './stats';
import { cached } from './offline';

export interface Match {
  id: string; player_slug: string; submitted_by: string; match_date: string; opponent: string; opponent_slug: string | null;
  result: Result; goals_for: number; goals_against: number; player_goals: number; player_assists: number;
  internal: boolean; mirror_of: string | null; screenshot_path: string | null; created_at: string;
}
export interface Totals { player_slug: string; played: number; wins: number; draws: number; losses: number; goals_for: number; goals_against: number; goals: number; assists: number; win_rate: number }
export interface Overall { played: number; wins: number; draws: number; losses: number; goals_for: number; goals_against: number; win_rate: number }
export interface NewMatch {
  player_slug: string; match_date: string; opponent: string; opponent_slug: string | null; result: Result;
  goals_for: number; goals_against: number; player_goals: number; player_assists: number; screenshot_path?: string | null;
}

const db = () => { if (!supabase) throw new Error('Accounts are not enabled in this build.'); return supabase; };
const MAX_BYTES = 480_000; // under the 500 KB rule, with headroom

export const getOverall = (): Promise<Overall> => cached('overall', loadOverall);
async function loadOverall(): Promise<Overall> {
  const { data, error } = await db().from('friendly_overall').select('*').maybeSingle();
  if (error) throw error;
  return (data as Overall | null) ?? { played: 0, wins: 0, draws: 0, losses: 0, goals_for: 0, goals_against: 0, win_rate: 0 };
}
export const getTotals = (): Promise<Totals[]> => cached('totals', loadTotals);
async function loadTotals(): Promise<Totals[]> {
  const { data, error } = await db().from('friendly_player_totals').select('*');
  if (error) throw error;
  return (data as Totals[]) ?? [];
}
export const getRecent = (limit = 30, slug?: string): Promise<Match[]> => cached(`recent:${slug ?? 'all'}:${limit}`, () => loadRecent(limit, slug));
async function loadRecent(limit: number, slug?: string): Promise<Match[]> {
  let q = db().from('friendly_matches').select('*').order('created_at', { ascending: false }).limit(limit);
  if (slug) q = q.eq('player_slug', slug);
  const { data, error } = await q;
  if (error) throw error;
  return (data as Match[]) ?? [];
}
export async function addMatch(m: NewMatch, userId: string, id?: string): Promise<string> {
  const { data, error } = await db().from('friendly_matches')
    .insert({ ...(id ? { id } : {}), ...m, submitted_by: userId, internal: m.opponent_slug !== null }).select('id').single();
  if (error) throw error;
  return (data as { id: string }).id;
}
export async function deleteMatch(id: string, shot?: string | null): Promise<void> {
  const { error } = await db().from('friendly_matches').delete().eq('id', id);
  if (error) throw error;
  if (shot) await db().storage.from('friendly-shots').remove([shot]);
}
export async function shotUrl(path: string): Promise<string | null> {
  const { data } = await db().storage.from('friendly-shots').createSignedUrl(path, 120);
  return data?.signedUrl ?? null;
}

/** Shrink a picked screenshot below ~480 KB (WebP, then smaller sizes) before upload. */
export async function compressShot(file: File, maxBytes = MAX_BYTES, maxSide = 1600): Promise<Blob & { w?: number; h?: number }> {
  const bmp = await createImageBitmap(file);
  let scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  for (let i = 0; i < 6; i++) {
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    for (const q of [0.82, 0.65, 0.5]) {
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', q));
      if (blob && blob.size <= maxBytes) return Object.assign(blob, { w: c.width, h: c.height });
    }
    scale *= 0.75;
  }
  throw new Error('That picture is too big. Pick a smaller screenshot.');
}
export async function uploadShot(blob: Blob, userId: string): Promise<string> {
  const path = `${userId}/${Date.now()}.webp`;
  const { error } = await db().storage.from('friendly-shots').upload(path, blob, { contentType: 'image/webp' });
  if (error) throw error;
  return path;
}
export async function removeShot(path: string) { await db().storage.from('friendly-shots').remove([path]); }
