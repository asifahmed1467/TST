import { z } from 'zod';
import type { Player } from '@/types/player';

const stat = z.number().min(1).max(99);

export const playerSchema = z.object({
  id: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'slug must be url-safe lowercase'),
  name: z.string().min(1),
  gamertag: z.string().optional(),
  role: z.string().optional(),
  position: z.enum(['GK', 'CB', 'LB', 'RB', 'DMF', 'CMF', 'AMF', 'LMF', 'RMF', 'LWF', 'RWF', 'SS', 'CF']),
  jerseyNumber: z.number().int().min(0).max(99),
  tier: z.enum(['legend', 'elite', 'pro', 'rising']),
  overall: stat,
  stats: z.object({
    pace: stat, shooting: stat, passing: stat, dribbling: stat, defending: stat, physical: stat,
  }),
  season: z
    .object({
      matches: z.number().min(0), goals: z.number().min(0), assists: z.number().min(0),
      motm: z.number().min(0).optional(), cleanSheets: z.number().min(0).optional(),
    })
    .optional(),
  photo: z.string().optional(),
  photoCutout: z.boolean().optional(),
  country: z.string().length(2).optional(),
  preferredFoot: z.enum(['Left', 'Right', 'Both']).optional(),
  playStyle: z.string().optional(),
  signatureSkill: z.string().optional(),
  quote: z.string().optional(),
  bio: z.string().optional(),
  joined: z.string().optional(),
  featured: z.boolean().optional(),
  socials: z
    .object({ youtube: z.string().optional(), tiktok: z.string().optional(), facebook: z.string().optional() })
    .optional(),
  highlights: z.array(z.string()).optional(),
  uid: z.string().optional(),
  device: z.string().optional(),
  freeAgent: z.boolean().optional(),
  verified: z.number().int().min(0).max(3).optional(),
  record: z
    .object({
      played: z.number().int().min(0), wins: z.number().int().min(0), draws: z.number().int().min(0),
      losses: z.number().int().min(0), winRate: z.number().min(0).max(100), contribution: z.number().min(0).max(100),
    })
    .optional(),
});

/** Returns human-readable problems; empty array = valid. */
export function validatePlayers(list: Player[]): string[] {
  const problems: string[] = [];
  const seen = { id: new Map<string, string>(), slug: new Map<string, string>(), jersey: new Map<number, string>() };

  list.forEach((p, i) => {
    const label = `players[${i}] "${p.name ?? '?'}"`;
    const res = playerSchema.safeParse(p);
    if (!res.success) {
      for (const issue of res.error.issues) problems.push(`${label}: ${issue.path.join('.')} — ${issue.message}`);
    }
    if (seen.id.has(p.id)) problems.push(`${label}: duplicate id "${p.id}" (also ${seen.id.get(p.id)})`);
    if (seen.slug.has(p.slug)) problems.push(`${label}: duplicate slug "${p.slug}" (also ${seen.slug.get(p.slug)})`);
    if (seen.jersey.has(p.jerseyNumber))
      problems.push(`${label}: duplicate jersey number ${p.jerseyNumber} (also ${seen.jersey.get(p.jerseyNumber)})`);
    seen.id.set(p.id, label);
    seen.slug.set(p.slug, label);
    seen.jersey.set(p.jerseyNumber, label);
  });
  return problems;
}

export function assertPlayersDev(list: Player[]): void {
  const problems = validatePlayers(list);
  if (problems.length) {
    console.error(`[roster] ${problems.length} problem(s) in src/data/players.ts:\n - ` + problems.join('\n - '));
  }
}
