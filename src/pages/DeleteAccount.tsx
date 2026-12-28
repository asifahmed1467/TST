import { useState, type FormEvent } from 'react';
import { Helmet } from 'react-helmet-async';
import { club } from '@/config/club.config';
import { supabase, supabaseConfigured } from '@/app/supabase';

const input = 'h-14 w-full rounded-2xl border border-white/15 bg-white/[0.07] px-4 text-base text-white placeholder:text-white/40 outline-none focus:border-[color:var(--aura-2)]';

/** Public page (also linked from the store listing): sign in again, then delete the account for good. */
export default function DeleteAccount() {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState(false);

  const run = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    if (!window.confirm('Delete your account and everything linked to it? This cannot be undone.')) return;
    setBusy(true); setMsg('');
    const { error: e1 } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    if (e1) { setBusy(false); setMsg('Wrong email or password.'); return; }
    // Remove this person's uploaded files too (best effort), then the account and its rows.
    try {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (uid) for (const bucket of ['memories', 'friendly-shots']) {
        const { data: files } = await supabase.storage.from(bucket).list(uid, { limit: 1000 });
        if (files?.length) await supabase.storage.from(bucket).remove(files.map((f) => `${uid}/${f.name}`));
      }
    } catch { /* the account is still deleted below */ }
    const { error: e2 } = await supabase.rpc('delete_my_account');
    await supabase.auth.signOut();
    setBusy(false);
    if (e2) setMsg('Could not delete the account. Try again or contact the club admin.'); else setDone(true);
  };

  return (
    <main id="main" className="relative min-h-[100dvh] px-5 pb-28 pt-28 md:px-10 md:pt-36">
      <Helmet><title>{`Delete account — ${club.name}`}</title></Helmet>
      <h1 className="font-display text-4xl font-black uppercase text-text-hi md:text-6xl">Delete account</h1>
      <div className="mt-6 max-w-md space-y-4 text-text-mid">
        <p>This permanently deletes your TST Hub account: your email, login, role, linked player and the friendly stats you added. Club data on the public site is not affected.</p>
        {!supabaseConfigured ? <p>Accounts are not enabled in this build.</p> : done ? (
          <p className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-emerald-200">Your account has been deleted.</p>
        ) : (
          <form onSubmit={run} className="flex flex-col gap-3">
            <input className={input} type="email" autoComplete="username" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <input className={input} type="password" autoComplete="current-password" placeholder="Password" required value={pw} onChange={(e) => setPw(e.target.value)} />
            {msg && <p role="alert" className="text-sm text-red-300">{msg}</p>}
            <button className="h-14 rounded-2xl bg-red-600 text-base font-bold uppercase tracking-wider text-white disabled:opacity-50" disabled={busy}>{busy ? 'Deleting…' : 'Delete my account'}</button>
          </form>
        )}
      </div>
    </main>
  );
}
