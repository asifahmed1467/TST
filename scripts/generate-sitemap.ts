// Writes public/sitemap.xml from static routes + players.ts slugs.
// Usage: tsx scripts/generate-sitemap.ts   (wire as `prebuild` — see HANDOFF.md)
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { club } from '../src/config/club.config';
import { players } from '../src/data/players';

const ROOT = resolve(import.meta.dirname, '..');
const STATIC_ROUTES = ['/', '/squad', '/tactics', '/trophies', '/club', '/memories', '/community', '/news', '/submit-stats', '/join'];

export function buildSitemap(base: string, slugs: string[], lastmod: string): string {
  const root = base.replace(/\/+$/, '');
  const entry = (path: string, priority: string) =>
    `  <url>\n    <loc>${root}${path}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <priority>${priority}</priority>\n  </url>`;
  const urls = [
    ...STATIC_ROUTES.map((r) => entry(r === '/' ? '/' : r, r === '/' ? '1.0' : '0.8')),
    ...slugs.map((s) => entry(`/player/${s}`, '0.6')),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

const base = process.env.SITE_URL || club.siteUrl;
if (!/^https?:\/\//.test(base)) {
  console.warn(`generate-sitemap: siteUrl "${base}" is not absolute; set SITE_URL or club.siteUrl. Using placeholder.`);
}
const xml = buildSitemap(/^https?:\/\//.test(base) ? base : 'https://example.com', players.map((p) => p.slug), new Date().toISOString().slice(0, 10));
const origin = (/^https?:\/\//.test(base) ? base : 'https://example.com').replace(/\/+$/, '');
writeFileSync(join(ROOT, 'public', 'sitemap.xml'), xml);
writeFileSync(join(ROOT, 'public', 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`);
console.log(`generate-sitemap: wrote public/sitemap.xml + robots.txt (${STATIC_ROUTES.length + players.length} urls)`);
