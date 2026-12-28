# TST Hub 1.0.0 (versionCode 1)

First release of the club app for **THE SCOUT OF TITANS (TST)**: the whole club website as an Android app, plus member accounts and friendly-match stats.

## What is in it
- Home, Squad (all 45 members), player profiles, Tactics, Trophies, Club stats (COBEG), Memories gallery with photo viewer, Settings.
- Phone bottom bar: Home · Squad · Add · Friendly · More.
- Login and sign-up with a 6-digit email code; each account is linked to one roster player. New accounts are members as soon as the code is confirmed; an admin can suspend (Pending) or promote (Admin). Forgot password also uses an emailed code.
- Friendly stats: add a match (score, your goals and assists, date, opponent, optional screenshot under 500 KB), undo, duplicate warning, Friendly Overall, per-player friendly stats, and Community / Friendly tabs on each profile. Matches between two TST players are marked **Internal** and counted once in the club total.
- Admin screen: change roles, suspend or reinstate someone, free a player link.
- Offline: matches added without internet are saved and sent later; the last loaded stats stay readable.
- Delete account inside the app and at `/delete-account` on the website.
- Session kept in the Android Keystore (encrypted). Passwords are never stored on the phone.

## Community stats vs Friendly stats
The COBEG numbers (club page and each player's "Match record") are the original data and are **never mixed** with friendly entries.

## Please read before sharing the app
1. **Player data is inside the app file.** In-game IDs, phone models and Facebook links of members are bundled in the APK, so anyone who gets the APK can read them. Get each player's consent, or remove those fields from `src/data/players.ts` before publishing.
2. **Music.** The app plays `public/sounds/phonk.mp3`. Confirm you have the right to distribute that track; otherwise replace it before release.
3. **Not affiliated with KONAMI.** The notice stays in Settings and the website footer. eFootball is a trademark of KONAMI.
4. Club photos are shown with the members' permission; check this for the new Memories photos too.
5. Sample data still on the site (matches, trophies, formations) is listed in `DATA_QUESTIONS.md`.

## Known limits
- Tested with automated tests and a phone-sized browser; only a short launch check of the shrunk release build was done on an emulator. **Not tested on a real phone.**
- Offline matches are sent without their screenshot.
- First-launch intro, pull-to-refresh, Squad search/filters and a Trophies layout shift are not done.
- The loader screen is briefly shown with the bottom bar faintly visible behind it.
