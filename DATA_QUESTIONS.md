# Data questions

Things in the existing data that look like sample data, guesses or possible mistakes.
Nothing here has been changed. They are listed so the owner can decide.

## Sample data (not real club history)
- `src/data/matches.ts`: six matches against "Nova FC", "Eclipse eSports", "Titan United" and others, dated Oct to Nov 2026. These do not match the real COBEG results in `clubStats.ts`.
- `src/data/trophies.ts`: "Founders Cup", "Season 1 Champions", "Golden Boot", "Aura Invitational". These look invented.
- `src/data/formations.ts`: generic formations. Fine if intended.
- `src/config/club.config.ts`: `siteUrl` is still `https://example.com`, social links are empty.

## Guessed or derived player data (`src/data/players.ts`)
- Every player except Asif has flat skill bars (pace, shooting, passing and so on all equal the overall). These are placeholders.
- Positions for everyone except Asif were guessed from shirt number (1 and 12 GK, 9 CF, and so on).
- `overall` for players with a record was derived with a formula (50 + win rate x 0.35 + games played bonus, capped 55 to 92). It is not an official rating.
- Asif's skill bars, `gamertag`, `role` ("Mastermind"), `quote` and `bio` were written for the site, not taken from COBEG. His `uid` is "000".
- Kawsar Jahan Murad is shown with shirt #35 because COBEG lists two players on #34.
- Three players have no `record`: Pantho Micheal Rodrigues, Himaloy Ahmed, Sultan Mahmud (COBEG lists no match history for them).
- Two players have no photo, so they show the silhouette.
- Tiers (pro, elite, rising) come from the COBEG team (Main, Legends, Academy), not from skill.
- Mumtahinul Islam is marked Captain from a marker on the COBEG squad page. `clubInfo` also names him captain.

## Club stats snapshot (`src/data/clubStats.ts`, taken 16 Dec 2026)
- `transferHistory` has 79 rows but the saved page matched 80 patterns, so one transfer may be missing.
- Upcoming fixtures were typed by hand from the fixtures page. Years are assumed to be 2026.
- Club news summaries are cut off mid-sentence because COBEG truncates them.
- The squad table counts per-player records for people who may have left the club since the snapshot. Duplicate names on COBEG (for example two "Arafat Islam" entries) kept the entry with more games.
- Player `record.contribution` is "share of the club's all-time goals" as COBEG shows it. It is not re-checked.

## Privacy
- `players.ts` includes game UIDs, device models and Facebook links for 45 named people. They were public on COBEG, but they are bundled into any app build. Get the players' consent before publishing the app.
