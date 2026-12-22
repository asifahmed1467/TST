// /account — signed-in user's settings: change password.
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PageMeta } from '@/components/ui/PageMeta';
import { useAuthStore } from '@/store/useAuthStore';

const field = 'glass min-h-12 w-full px-4 text-text-hi placeholder:text-text-mid focus:outline-none focus-visible:ring-2 focus-visible:ring-aura-1';
const lab = 'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-mid';

export default function Account() {
  const { user, ready, change } = useAuthStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (String(f.get('next')) !== String(f.get('again'))) return setError('The two new passwords do not match.');
    setBusy(true); setError(''); setDone(false);
    try { await change(String(f.get('current')), String(f.get('next'))); setDone(true); form.reset(); } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }

  return (
    <main id="main" className="grid min-h-[100dvh] place-items-center px-4 pb-16 pt-28">
      <PageMeta title="My account" description="Account settings" path="/account" noindex />
      <div className="glass glass--glow w-full max-w-md p-6 sm:p-8">
        <p className="eyebrow">My account</p>
        {ready && !user ? <h1 className="sr-only">My account</h1> : null}
        {!ready ? <p className="mt-4 text-text-mid" aria-busy>Loading…</p>
          : !user ? <p className="mt-4 text-text-mid">Please <Link className="text-text-hi underline decoration-aura-1 underline-offset-4" to="/login?next=/account">log in</Link>.</p>
          : (
            <>
              <h1 className="mt-3 font-display text-2xl font-black uppercase text-text-hi">{user.name}</h1>
              <h2 className="mt-6 font-display text-sm font-bold uppercase tracking-wider text-aura-1">Change password</h2>
              <form onSubmit={submit} className="mt-4 grid gap-4">
                <label className="block"><span className={lab}>Current password</span><input name="current" type="password" required autoComplete="current-password" className={field} /></label>
                <label className="block"><span className={lab}>New password</span><input name="next" type="password" required minLength={8} maxLength={100} autoComplete="new-password" className={field} /></label>
                <label className="block"><span className={lab}>Repeat new password</span><input name="again" type="password" required minLength={8} maxLength={100} autoComplete="new-password" className={field} /></label>
                <p role="alert" aria-live="polite" className={`min-h-5 text-sm ${done ? 'text-aura-2' : 'text-aura-3'}`}>{done ? 'Password changed. Your other devices were signed out.' : error}</p>
                <button disabled={busy} className="btn-primary min-h-12 font-display text-sm font-bold uppercase tracking-wider disabled:opacity-60">{busy ? 'Saving…' : 'Change password'}</button>
              </form>
            </>
          )}
      </div>
    </main>
  );
}
