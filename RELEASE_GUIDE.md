# TST Hub: release guide

Package `com.tst.hub` · version `1.0.0` (code 1) · target SDK 36 · min SDK 24.

## 0. One-time setup
- Java 21 (Android Studio's own Java 25 is too new for Gradle 8.14). This machine has it in `%USERPROFILE%\.gradle\jdks\eclipse_adoptium-21-amd64-windows.2`.
- Android SDK with build-tools 36.0.0 (already installed).
- Supabase project made and `.env.local` filled in: see `SUPABASE_SETUP.md`. **Without those two keys the app builds but has no login or friendly stats.**

## 1. Create your signing key (ONLY YOU do this, ONCE)
Run in PowerShell and answer the questions. It asks you to choose the passwords, so I never see them:

```powershell
& "$env:USERPROFILE\.gradle\jdks\eclipse_adoptium-21-amd64-windows.2\bin\keytool.exe" -genkeypair -v -keystore C:\Keys\tst-hub-release.jks -alias tst-hub -keyalg RSA -keysize 2048 -validity 10000
```
- Put the `.jks` file **outside the project** (e.g. `C:\Keys\`) and **back it up** (cloud drive + USB) together with the passwords. If you lose it you cannot update the app later under the same signing key (Play App Signing lets Google reset an *upload* key, but keep it safe anyway).
- `*.jks`, `*.keystore` and `keystore.properties` are in `.gitignore` and a test fails if one is ever committed.

## 2. Build
```powershell
npm test                       # all green first
npm run build
npx cap sync android
cd android
$env:JAVA_HOME = "$env:USERPROFILE\.gradle\jdks\eclipse_adoptium-21-amd64-windows.2"
.\gradlew assembleRelease bundleRelease
cd ..
```
Release builds have code shrinking (R8) and resource shrinking on. Output (unsigned) is in `android\app\build\outputs`.

## 3. Sign (you type the passwords)
```powershell
.\scripts\sign-release.ps1 -Keystore C:\Keys\tst-hub-release.jks -Alias tst-hub
```
Result in `store\signed\`: `TST-Hub-1.0.0.apk` (install directly / share) and `TST-Hub-1.0.0.aab` (upload to Google Play). That folder is git-ignored.

## 4. Test the signed APK on a real phone
Copy the APK to the phone and install it (allow "install unknown apps"), or `adb install store\signed\TST-Hub-1.0.0.apk`. Check:
1. Splash then login. Sign up with a real email, type the 6-digit code.
2. You are in right away as a member. Make yourself admin with `supabase/first_admin.sql` and reopen the app.
3. Add a friendly match, see it in Friendly, undo works, an Internal match shows for both players.
4. Airplane mode: add a match, see the "Offline" strip, turn internet on: it is sent.
5. Back button: closes menus, goes back, double-press on Home exits.
6. Settings → Log out, then log in again (session is remembered after closing the app).
7. Settings → Delete account (use a throwaway account).

## 5. Google Play (optional)
1. Create a Play Console developer account (one-time US$25).
2. Create app → upload `TST-Hub-1.0.0.aab` to Internal testing first.
3. Fill in the store listing. You need: the 512×512 icon (`store/play-store-icon-512.png`), a 1024×500 feature graphic, 2+ phone screenshots, a short and full description.
4. **Privacy policy URL:** `https://scout-of-titans.vercel.app/privacy` (deploy the website first: `npx vercel deploy --prod --yes`).
5. **Data safety form:** collects email and name (account), user-generated content (friendly stats, screenshots); no ads, no analytics, no sale of data; encrypted in transit; users can request deletion.
6. **Account deletion URL:** `https://scout-of-titans.vercel.app/delete-account`.
7. Content rating questionnaire, target audience 13+.

## 6. Updating later
Raise `versionCode` (+1) and `versionName` in `android/app/build.gradle` and `src/app/version.ts`, then repeat steps 2–3.

## Not verified by me
Everything in step 4 on a real phone, Play Console acceptance, and sign-up emails at volume (set custom SMTP, see `SUPABASE_SETUP.md`).
