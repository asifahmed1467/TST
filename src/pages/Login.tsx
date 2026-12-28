// /login — log in or create an account (email + password).
import { usePlayersVersion } from '@/store/usePlayerEditsStore';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PageMeta } from '@/components/ui/PageMeta';
import { getAllPlayers } from '@/data/selectors';
import { AuthError, useAuthStore } from '@/store/useAuthStore';

const field = 'glass min-h-12 w-full px-4 text-text-hi placeholder:text-text-mid focus:outline-none focus-visible:ring-2 focus-visible:ring-aura-1';
const lab = 'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-mid';

function strength(p: string): { score: number; label: string } {
  let s = 0;
  if (p.length >= 8) s++; if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return { score: s, label: ['Too short', 'Weak', 'OK', 'Good', 'Strong'][p.length < 8 ? 0 : Math.max(1, s)] };
}

export default function Login() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { user, login, signup, resend, forgot, mailEnabled } = useAuthStore();
  // 'check' = we emailed a confirmation link; 'forgot' = ask for a reset link; 'forgot-sent' = reset link emailed.
  const [view, setView] = useState<'form' | 'check' | 'forgot' | 'forgot-sent'>('form');
  const [sentTo, setSentTo] = useState('');
  const [note, setNote] = useState('');
  const [mode, setMode] = useState<'login' | 'signup'>(params.get('mode') === 'signup' ? 'signup' : 'login');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pw, setPw] = useState('');
  const [nameVal, setNameVal] = useState('');
  const [playerSlug, setPlayerSlug] = useState('');
  const pv = usePlayersVersion();
  const players = useMemo(() => getAllPlayers().slice().sort((a, b) => a.name.localeCompare(b.name)), [pv]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = (() => { const n = params.get('next') ?? '/'; return n.startsWith('/') && !n.startsWith('//') ? n : '/'; })();

  useEffect(() => { if (user) nav(next, { replace: true }); }, [user, next, nav]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError('');
    const email = String(f.get('email') ?? '').trim();
    try {
      if (view === 'forgot') { await forgot(email); setSentTo(email); setView('forgot-sent'); return; }
      if (mode === 'login') await login({ email, password: String(f.get('password')) });
      else {
        const res = await signup({ name: String(f.get('name')), email, password: String(f.get('password')), playerSlug: String(f.get('player') ?? '') || undefined, website: String(f.get('website') ?? '') });
        if (res.pending) { setSentTo(email); setView('check'); }
      }
    } catch (err) {
      setError((err as Error).message);
      if (err instanceof AuthError && err.needsVerify) { setSentTo(email); setView('check'); setError(''); }
    } finally { setBusy(false); }
  }
  const st = strength(pw);

  async function again() {
    setNote(''); setError('');
    try { await resend(sentTo); setNote('Sent again. Check your inbox and spam folder.'); } catch (e) { setError((e as Error).message); }
  }

  return (
    <main id="main" className="grid min-h-[100dvh] place-items-center px-4 pb-16 pt-28">
      <PageMeta title={mode === 'login' ? 'Log in' : 'Create account'} description="Log in to post news and add match stats." path="/login" noindex />
      <div className="glass glass--glow grid w-full max-w-4xl overflow-hidden md:grid-cols-[1fr_1.1fr]">
        <aside className="relative hidden flex-col justify-between overflow-hidden p-8 md:flex" style={{ background: 'linear-gradient(160deg, color-mix(in srgb, var(--aura-1) 22%, #05070f), #05070f 60%, color-mix(in srgb, var(--aura-2) 18%, #05070f))' }}>
          <div aria-hidden className="pointer-events-none absolute -left-16 -top-16 h-72 w-72 rounded-full" style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--aura-1) 50%, transparent), transparent 70%)' }} />
          <div className="relative">
            <p className="eyebrow">The Scout of Titans</p>
            <h2 className="mt-3 font-display text-3xl font-black uppercase leading-tight text-text-hi">Your club.<br />Your name.<br />Your stats.</h2>
          </div>
          <ul className="relative mt-8 space-y-3 text-sm text-text-mid">
            <li>✦ Post your pack pulls on the news feed</li>
            <li>✦ Add match screenshots to Overall stats</li>
            <li>✦ 2 news posts per day, one account each</li>
          </ul>
        </aside>

        <section className="p-6 sm:p-8" aria-labelledby="auth-title">
          {view === 'check' ? (
            <div role="status" className="py-4 text-center">
              <p aria-hidden className="text-5xl">✉️</p>
              <h1 id="auth-title" className="mt-4 font-display text-2xl font-black uppercase text-text-hi">Check your email</h1>
              <p className="mx-auto mt-3 max-w-xs text-sm text-text-mid">We sent a confirmation link to <strong className="text-text-hi">{sentTo}</strong>. Tap it to activate your account, then log in. The link works for 24 hours.</p>
              <p aria-live="polite" className="mt-3 min-h-5 text-sm text-aura-2">{note}</p>
              <p role="alert" className="min-h-5 text-sm text-aura-3">{error}</p>
              <button type="button" onClick={() => void again()} className="mt-2 min-h-11 rounded-full border border-white/20 px-5 text-xs font-bold uppercase tracking-wider text-text-hi">Send the email again</button>
              <p className="mt-4"><button type="button" className="text-sm text-text-mid underline underline-offset-4" onClick={() => { setView('form'); setMode('login'); setNote(''); setError(''); }}>Back to log in</button></p>
            </div>
          ) : view === 'forgot-sent' ? (
            <div role="status" className="py-4 text-center">
              <p aria-hidden className="text-5xl">✉️</p>
              <h1 id="auth-title" className="mt-4 font-display text-2xl font-black uppercase text-text-hi">Check your email</h1>
              <p className="mx-auto mt-3 max-w-xs text-sm text-text-mid">If an account exists for <strong className="text-text-hi">{sentTo}</strong>, we sent a link to choose a new password. It works for 1 hour. Check spam too.</p>
              <p className="mt-6"><button type="button" className="text-sm text-text-mid underline underline-offset-4" onClick={() => { setView('form'); setMode('login'); }}>Back to log in</button></p>
            </div>
          ) : view === 'forgot' ? (
            <>
              <h1 id="auth-title" className="font-display text-2xl font-black uppercase text-text-hi">Forgot password?</h1>
              <p className="mt-1 text-sm text-text-mid">Enter your email and we will send you a link to choose a new one.</p>
              <form onSubmit={submit} className="mt-6 grid gap-4">
                <label className="block"><span className={lab}>Email</span>
                  <input name="email" type="email" required autoComplete="email" inputMode="email" placeholder="you@example.com" className={field} /></label>
                <p role="alert" aria-live="assertive" className="min-h-5 text-sm text-aura-3">{error}</p>
                <button disabled={busy} className="btn-primary min-h-12 font-display text-sm font-bold uppercase tracking-wider disabled:opacity-60">{busy ? 'Please wait…' : 'Send reset link'}</button>
              </form>
              <p className="mt-5 text-center"><button type="button" className="text-sm text-text-mid underline underline-offset-4" onClick={() => { setView('form'); setError(''); }}>Back to log in</button></p>
            </>
          ) : (
          <>
          <div role="tablist" aria-label="Account" className="mb-6 grid grid-cols-2 rounded-2xl bg-white/5 p-1">
            {(['login', 'signup'] as const).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setError(''); }}
                className="min-h-11 rounded-xl font-display text-xs font-bold uppercase tracking-wider text-text-mid transition-colors aria-selected:bg-white/10 aria-selected:text-text-hi">
                {m === 'login' ? 'Log in' : 'Sign up'}
              </button>
            ))}
          </div>
          <h1 id="auth-title" className="font-display text-2xl font-black uppercase text-text-hi">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
          <p className="mt-1 text-sm text-text-mid">{mode === 'login' ? 'Log in to post news and add stats.' : mailEnabled ? 'We will email you a link to confirm your address.' : 'It takes 20 seconds.'}</p>

          <form onSubmit={submit} className="mt-6 grid gap-4" noValidate={false}>
            {mode === 'signup' ? (
              <label className="block"><span className={lab}>Your name</span>
                <input name="name" required minLength={2} maxLength={40} value={nameVal} onChange={(e) => setNameVal(e.target.value)} autoComplete="name" placeholder="e.g. Asif Ahmed" className={field} /></label>
            ) : null}
            <label className="block"><span className={lab}>Email</span>
              <input name="email" type="email" required autoComplete="email" inputMode="email" placeholder="you@example.com" className={field} /></label>
            <label className="block"><span className={lab}>Password</span>
              <div className="relative">
                <input name="password" type={show ? 'text' : 'password'} required minLength={8} maxLength={100} value={pw} onChange={(e) => setPw(e.target.value)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="At least 8 characters" className={`${field} pr-20`} />
                <button type="button" onClick={() => setShow((s) => !s)} aria-pressed={show} className="absolute right-0.5 top-0.5 min-h-11 rounded-xl px-3 text-xs font-bold uppercase tracking-wider text-text-mid hover:text-text-hi">{show ? 'Hide' : 'Show'}</button>
              </div>
              {mode === 'signup' && pw ? (
                <div className="mt-2" aria-live="polite">
                  <div className="flex gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className="h-1 flex-1 rounded-full" style={{ background: i < st.score && pw.length >= 8 ? ['#ff4d6d', '#ffb703', '#a3e635', '#2fd8ff'][Math.min(3, st.score - 1)] : 'rgba(255,255,255,.12)' }} />)}</div>
                  <p className="mt-1 text-xs text-text-mid">{st.label}</p>
                </div>
              ) : null}
            </label>
            {mode === 'signup' ? (
              <label className="block"><span className={lab}>I am a squad player (optional)</span>
                <select name="player" value={playerSlug} onChange={(e) => { const v = e.target.value; setPlayerSlug(v); const pl = players.find((x) => x.slug === v); if (pl) setNameVal(pl.name); }} className={field}>
                  <option value="">No, I am a fan or guest</option>
                  {players.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
                </select></label>
            ) : null}
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
            {mode === 'login' && mailEnabled ? <p className="-mt-2 text-right"><button type="button" className="text-xs text-text-mid underline underline-offset-4 hover:text-text-hi" onClick={() => { setView('forgot'); setError(''); }}>Forgot password?</button></p> : null}
            <p role="alert" aria-live="assertive" className="min-h-5 text-sm text-aura-3">{error}</p>
            <button disabled={busy} className="btn-primary min-h-12 font-display text-sm font-bold uppercase tracking-wider disabled:opacity-60">
              {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
            </button>
          </form>
          <p className="mt-5 text-center text-sm text-text-mid">
            {mode === 'login' ? 'New here? ' : 'Already have an account? '}
            <button type="button" className="inline-flex min-h-11 items-center px-1 font-semibold text-text-hi underline decoration-aura-1 underline-offset-4" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}>
              {mode === 'login' ? 'Create an account' : 'Log in'}
            </button>
          </p>
          </>
          )}
          <p className="mt-4 text-center text-xs text-text-mid"><Link to="/" className="inline-flex min-h-11 items-center px-2 underline underline-offset-4">Back to home</Link></p>
        </section>
      </div>
    </main>
  );
}
