# TST Hub: Android plan

Branch: `android-app` (from `main`). Data guard: `tests/dataIntegrity.test.ts` (97 files, SHA-256).

| Phase | Work | Output |
|---|---|---|
| 1 | Audit, branch, checksums, plan | this file, `DATA_QUESTIONS.md`, guard test |
| 2 | Capacitor 8 + Android project, `com.tst.hub`, adaptive icon, splash | app runs on a phone/emulator |
| 3 | Mobile shell: bottom nav, More sheet, back button, safe areas, tables to cards, settings page | all 7 pages usable at 360 px |
| 4 | Supabase: migrations, Auth, 6-digit code verify/reset, roles, secure session storage, autofill | login/signup flow, RLS |
| 5 | Friendly stats: form, Friendly tab, player tabs, admin screen, SQL views | uploads update stats |
| 6 | Offline queue, caching, performance, RLS tests | permission tests pass |
| 7 | Release signing, APK + AAB, docs | `RELEASE_GUIDE.md`, `RELEASE_NOTES.md`, `privacy-policy.md` |

Decisions: keep the web code; new code lives in `src/app/**`, `src/friendly/**` and `supabase/**`, never in the protected data folders.
Friendly numbers come from SQL views over `friendly_matches` and are shown separately from the COBEG numbers.
