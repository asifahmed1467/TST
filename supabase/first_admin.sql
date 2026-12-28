-- Run ONCE in the Supabase SQL editor, after you have signed up in the app and
-- confirmed your email code. Replace the address with yours.
update public.profiles set role = 'admin' where email = 'YOUR-EMAIL@example.com';
