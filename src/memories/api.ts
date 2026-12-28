import { supabase } from '@/app/supabase';
import { compressShot } from '@/friendly/api';
import type { MemoryPhoto } from './photos';

export interface MemoryRow { id: string; uploaded_by: string; path: string; caption: string | null; width: number | null; height: number | null; created_at: string }
export interface UploadedMemory extends MemoryPhoto { uploadedBy: string; path: string; caption: string | null; createdAt: string }

const BUCKET = 'memories';
const db = () => { if (!supabase) throw new Error('Accounts are not enabled in this build.'); return supabase; };

/** Newest first. Signed links are short lived, so they are fetched fresh each time the page opens. */
export async function listUploaded(): Promise<UploadedMemory[]> {
  const { data, error } = await db().from('memories').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  const rows = (data as MemoryRow[]) ?? [];
  if (!rows.length) return [];
  const { data: urls, error: e2 } = await db().storage.from(BUCKET).createSignedUrls(rows.map((r) => r.path), 3600);
  if (e2) throw e2;
  const byPath = new Map((urls ?? []).map((u) => [u.path, u.signedUrl]));
  return rows.flatMap((r) => {
    const src = byPath.get(r.path);
    return src ? [{ id: r.id, src, width: r.width ?? 1200, height: r.height ?? 900, alt: r.caption || 'Squad memory', uploadedBy: r.uploaded_by, path: r.path, caption: r.caption, createdAt: r.created_at }] : [];
  });
}

/** Shrinks the picture (about 900 KB at most, 1920 px on the long side) then stores it and its row. */
export async function uploadMemory(file: File, userId: string, caption: string): Promise<void> {
  if (!/^image\//.test(file.type)) throw new Error('Pick a picture (JPG, PNG or WebP).');
  const blob = await compressShot(file, 900_000, 1920);
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
  const up = await db().storage.from(BUCKET).upload(path, blob, { contentType: 'image/webp' });
  if (up.error) throw up.error;
  const { error } = await db().from('memories').insert({ uploaded_by: userId, path, caption: caption.trim().slice(0, 140) || null, width: blob.w ?? null, height: blob.h ?? null });
  if (error) { await db().storage.from(BUCKET).remove([path]); throw error; }
}

export async function deleteMemory(m: UploadedMemory): Promise<void> {
  const { error } = await db().from('memories').delete().eq('id', m.id);
  if (error) throw error;
  await db().storage.from(BUCKET).remove([m.path]);
}
