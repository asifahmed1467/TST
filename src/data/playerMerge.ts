// Applies admin edits (from the database) on top of the built-in roster. Pure, so it is easy to test.
import type { Player } from '@/types/player';

export interface PlayerEdit { slug: string; data: Partial<Player>; hidden: boolean; isNew: boolean }

export function mergePlayers(base: Player[], edits: PlayerEdit[]): Player[] {
  const by = new Map(edits.map((e) => [e.slug, e]));
  const out: Player[] = [];
  for (const p of base) {
    const e = by.get(p.slug);
    if (!e) { out.push(p); continue; }
    if (e.hidden) continue;
    const d = e.data;
    out.push({ ...p, ...d, stats: { ...p.stats, ...(d.stats ?? {}) }, socials: d.socials ? { ...p.socials, ...d.socials } : p.socials, slug: p.slug, id: p.id });
  }
  for (const e of edits) {
    if (e.isNew && !e.hidden && !base.some((p) => p.slug === e.slug)) out.push({ ...(e.data as Player), slug: e.slug, id: e.slug });
  }
  return out;
}
