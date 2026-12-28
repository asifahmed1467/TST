# Supabase setup (about 10 minutes, free plan)

1. Go to https://supabase.com, sign up, click **New project**. Pick a name (e.g. `tst-hub`), a strong database password (save it somewhere safe), and the region closest to Bangladesh (Singapore or Mumbai).
2. Wait until the project says it is ready.
3. **Run the database script:** left menu **SQL Editor** → **New query** → paste the whole of `supabase/migrations/0001_profiles_roles.sql` → **Run**. It should say "Success".
4. **Make the 6-digit email code:** **Authentication → Email Templates → Confirm signup**. Change the body to:
   ```html
   <h2>Your TST Hub code</h2>
   <p>Enter this code in the app: <strong>{{ .Token }}</strong></p>
   ```
   Save. (Without this, users get a link instead of a code.)
5. **Authentication → Providers → Email:** keep "Confirm email" ON. Under **Authentication → Sign In / Providers** you may lower the minimum password length, but 8 is what the app asks for.
6. **Get the two keys:** **Project Settings → API** (or **Connect**). Copy:
   - **Project URL** (looks like `https://abcd1234.supabase.co`)
   - **anon / public key** (long text starting `eyJ…` or `sb_publishable_…`)
   
   **Do NOT use the `service_role` / secret key anywhere in this project.**
7. In the project folder, create `.env.local` (copy `.env.example`) and paste the two values. Keep any existing lines.
8. Rebuild: `npm run build && npx cap sync android`, then build the APK.
9. **Make yourself the first admin:** open the app, sign up and type the emailed code. You get in right away as a member (there is no approval step). Then in the SQL Editor run `supabase/first_admin.sql` (put your email in it) and reopen the app: you now see Admin under More.

## Email limits (important)
Supabase's built-in email sender allows only a few emails per hour and is meant for testing. For the real club, set a **custom SMTP** server (Authentication → SMTP Settings), e.g. Resend, Brevo or Gmail app password. Otherwise sign-up codes will stop arriving when several members join.

## Tests
`npm test` runs `tests/db/rls.test.ts`, which executes the migration on an in-memory Postgres and checks the permissions (no one can make themselves admin, users see only their own row, one player per account, delete-account works).

## Forgot password
The app's "Forgot password?" sends a 6-digit code too. Edit **Authentication → Email Templates → Reset password** and use the same body style:
```html
<h2>Your TST Hub password code</h2>
<p>Enter this code in the app: <strong>{{ .Token }}</strong></p>
```
