export interface NewsPost { id: string; name: string; player: string; coins: number; message?: string; headline: string; image?: string; createdAt: string }

export async function fetchNews(): Promise<NewsPost[]> {
  const r = await fetch('/api/news');
  if (!r.ok) throw new Error('Could not load news');
  return ((await r.json()) as { posts: NewsPost[] }).posts;
}

export async function postNews(input: { name: string; coins: number; player: string; message?: string; image?: string; website?: string }): Promise<NewsPost> {
  const r = await fetch('/api/news', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) });
  const data = (await r.json().catch(() => ({}))) as { post?: NewsPost; error?: string };
  if (!r.ok || !data.post) throw new Error(data.error ?? 'Could not post your news');
  return data.post;
}

/** Downscale + re-encode to JPEG (max 1200px) so uploads stay small and EXIF is dropped. */
export async function prepareImage(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Pick a JPG, PNG or WebP picture.');
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82).replace('data:image/jpeg', 'data:image/jpeg');
}

export function timeAgo(iso: string): string {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
