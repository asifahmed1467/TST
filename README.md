# eFootball Aura — Club Website

A cinematic, data-driven website for an eFootball club: dark void, glowing violet/cyan/magenta/gold aura,
3D hero, player carousel, tactics board, trophies and a join flow. Built with Vite, React 18, TypeScript,
Tailwind 3, React Three Fiber, GSAP/ScrollTrigger, Lenis and Framer Motion.

## 1. Install & run

```bash
npm i
npm run dev        # http://localhost:5173
npm run build      # type-check + production build (also regenerates sitemap)
npm run preview    # serve the production build
npm run lint
npm test           # unit tests (vitest)
npm run e2e        # Playwright end-to-end (needs a browser; PW_CHANNEL=msedge uses installed Edge)
npm run check:bundle   # fails if initial JS exceeds 250 KB gzip
```

Dev-only: add `?players=N` to any URL (e.g. `/squad?players=30`) to preview the site with N simulated players.
Add `?fps=1` to show the FPS meter on 3D scenes.

## 2. Add / edit a player

Players live in **one file**: `src/data/players.ts`. Nothing else is hard-coded — carousel, roster, tactics bench,
stats counters and profile pages all update automatically (0 to 50+ players).

1. Drop the photo in `raw-photos/` named `<slug>.jpg` (or `.png` for a cut-out), then run `npm run optimize-images`.
   Output goes to `public/players/<slug>.webp`.
2. Add an object to `players.ts`.
3. Done.

```ts
{
  id: 'p13',                      // unique
  slug: 'nova-striker',           // unique, used in /player/nova-striker and the photo file name
  name: 'Real Name',
  gamertag: 'NovaStriker',
  role: 'Captain',                // optional: Captain | Vice Captain | ...
  position: 'CF',                 // GK CB LB RB DMF CMF AMF LMF RMF LWF RWF SS CF
  jerseyNumber: 9,                // unique
  tier: 'legend',                 // legend | elite | pro | rising (drives aura color + card style)
  overall: 94,
  featured: true,                 // optional: shown in the home spotlight
  stats: { pace: 90, shooting: 96, passing: 82, dribbling: 91, defending: 45, physical: 84 }, // 0-99
  season: { matches: 48, goals: 52, assists: 14, motm: 18 },
  country: 'BD',                  // ISO code, optional
  preferredFoot: 'Right',
  playStyle: 'Goal Poacher',
  signatureSkill: 'Curled Finish',
  quote: 'The aura never sleeps.',
  bio: 'Short story shown on the profile page.',
  photo: '/players/nova-striker.webp', // optional; omit to use the silhouette
  joined: '2024-01-10',
}
```

In dev, the roster is validated on startup (Zod): duplicate id / slug / jersey number and out-of-range stats are
reported in the console.

## 3. Club name, colors, crest, socials, manifesto

Edit `src/config/club.config.ts`:

- `name`, `shortName`, `tagline`, `manifesto`, `foundedYear`, `siteUrl` (**set your real domain** for SEO / sitemap / OG tags).
- `theme`: `primary`, `secondary`, `accent`, `legend` — applied as CSS variables at runtime.
- `socials`: Discord / YouTube / Facebook / TikTok / WhatsApp links (empty ones are hidden).
- `joinRequirements`, `tryoutSteps`, `defaultFormation`.
- Crest: replace `public/club/crest.svg` (or point `crest` at a PNG).

Club name and tagline are set in `club.config.ts` (also in `index.html` and `public/manifest.webmanifest`). Background music: `public/sounds/aura-farming.mp3`, started by `src/lib/music.ts` (see Music below).

## 4. Matches and trophies

`src/data/matches.ts`:

```ts
{ id: 'm7', date: '2026-12-05', opponent: 'Nova FC', scoreFor: 3, scoreAgainst: 1, competition: 'League', highlightsUrl: 'https://youtu.be/…' }
```

`src/data/trophies.ts`:

```ts
{ id: 't5', name: 'Winter Cup', competition: 'Inter-Club Cup', date: '2026-12-20', type: 'cup', description: 'Optional text.' } // type: cup | medal | star
```

Formations (11 slots each) are in `src/data/formations.ts`.

## 5. Photo guidelines

- **800 × 1200 px** portrait, subject centered, face in the upper third.
- Best aura effect: a **transparent-background cut-out PNG** (the glow wraps the silhouette).
- Plain JPG works too; the optimizer converts everything to `.webp`.
- Keep files under ~300 KB after optimization; the script handles resize + compression.

## 6. Deploy to Vercel

1. Push the repo to GitHub and import it in Vercel (framework preset: **Vite**; build `npm run build`, output `dist`).
2. `vercel.json` already contains the SPA rewrite so deep links like `/player/<slug>` work.
3. Set `siteUrl` in `club.config.ts` to the production domain before the final build.
4. Or via CLI: `npx vercel` (preview) / `npx vercel --prod`.

## Project notes

- Motion, color and glow rules: spec §17 ("Aura Motion & Color Bible"); tokens in `src/motion/tokens.ts` and `src/styles/theme.css`.
- Quality tiers (low / medium / high) are auto-detected (GPU, cores, memory, FPS probe); users can override graphics in the UI.
  `prefers-reduced-motion` and missing WebGL both switch to static fallbacks.
- Ownership notes and cross-module requests: `HANDOFF.md`; progress: `PROGRESS.md`; audit: `QA_REPORT.md`.

## Music

`public/sounds/aura-farming.mp3` plays automatically when the site opens, fading in. Browsers block audible autoplay until the
visitor interacts, so if it is blocked the track starts on the first click, tap or key press. The sound icon in the navbar
mutes it; a muted choice is remembered. To change the track, replace the file (keep the name) or edit `SRC` in `src/lib/music.ts`.
