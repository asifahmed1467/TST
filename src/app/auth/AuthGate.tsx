import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { useLocation } from 'react-router-dom';
import { players } from '@/data/players';
import { supabase, supabaseConfigured } from '../supabase';
import { useAuth } from './AuthContext';

const crest = '/club/crest.png';
const input = 'h-14 w-full rounded-2xl border border-white/15 bg-white/[0.07] px-4 text-base text-white placeholder:text-white/40 outline-none focus:border-[color:var(--aura-2)]';
const btn = 'h-14 w-full rounded-2xl bg-[linear-gradient(90deg,#7c3aed,#06b6d4)] text-base font-bold uppercase tracking-wider text-white disabled:opacity-50';
const link = 'min-h-11 text-sm font-semibold text-[color:var(--aura-2)] underline underline-offset-4';

/** Routes that stay public even inside the app (store requirement: delete-account + policy). */
const PUBLIC = ['/delete-account', '/privacy'];
const OTHER = '__other__';

function Shell({ children, title, sub }: { children: ReactNode; title: string; sub?: string }) {
  return (
    <div className="fixed inset-0 z-[300] overflow-y-auto bg-black px-6 pb-10 pt-[max(2.5rem,env(safe-area-inset-top))]">
      <div className="mx-auto flex min-h-full w-full max-w-sm flex-col justify-center gap-5">
        <img src={crest} alt="" className="mx-auto h-20 w-20 object-contain" />
        <div className="text-center">
          <h1 className="font-display text-3xl font-black uppercase text-white">{title}</h1>
          {sub && <p className="mt-2 text-sm text-text-mid">{sub}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}

function Err({ msg }: { msg: string }) {
  return msg ? <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">{msg}</p> : null;
}

function lastEmail(): string { try { return localStorage.getItem('tst.lastEmail') ?? ''; } catch { return ''; } }
function rememberEmail(e: string) { try { localStorage.setItem('tst.lastEmail', e); } catch { /* unavailable */ } }

function friendly(m: string): string {
  if (/invalid login/i.test(m)) return 'Wrong email or password.';
  if (/not confirmed/i.test(m)) return 'Email not confirmed yet. Use Sign up to get a new code.';
  if (/already registered|already been registered/i.test(m)) return 'This email already has an account. Log in instead.';
  if (/rate limit|too many/i.test(m)) return 'Too many tries. Wait a minute and try again.';
  if (/token|expired|invalid/i.test(m)) return 'That code is wrong or expired.';
  if (/fetch|network/i.test(m)) return 'No internet connection.';
  return m;
}

function Login({ onSignup, onForgot }: { onSignup: () => void; onForgot: () => void }) {
  const [email, setEmail] = useState(lastEmail());
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password: pw });
    setBusy(false);
    if (error) setErr(friendly(error.message)); else rememberEmail(email.trim());
  };
  return (
    <Shell title="Welcome back" sub="Log in to your TST Hub account">
      <form onSubmit={submit} className="flex flex-col gap-3" autoComplete="on">
        <input className={input} type="email" name="email" autoComplete="username" inputMode="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={input} type="password" name="password" autoComplete="current-password" placeholder="Password" required value={pw} onChange={(e) => setPw(e.target.value)} />
        <Err msg={err} />
        <button className={btn} disabled={busy}>{busy ? 'Please wait…' : 'Log in'}</button>
      </form>
      <button type="button" className={link} onClick={onForgot}>Forgot password?</button>
      <button type="button" className={link} onClick={onSignup}>New here? Create an account</button>
    </Shell>
  );
}

function Forgot({ onBack }: { onBack: () => void }) {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState(lastEmail());
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const send = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    const { error } = await supabase!.auth.resetPasswordForEmail(email.trim());
    setBusy(false);
    if (error) setErr(friendly(error.message)); else setStep('code');
  };
  const reset = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (pw.length < 8) { setErr('Password needs at least 8 characters.'); return; }
    setBusy(true);
    const { error } = await supabase!.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'recovery' });
    if (error) { setBusy(false); setErr(friendly(error.message)); return; }
    const { error: e2 } = await supabase!.auth.updateUser({ password: pw });
    setBusy(false);
    if (e2) setErr(friendly(e2.message)); else rememberEmail(email.trim()); // signed in by now; the gate moves on by itself
  };
  if (step === 'code') {
    return (
      <Shell title="New password" sub={`Enter the 6-digit code we emailed to ${email}`}>
        <form onSubmit={reset} className="flex flex-col gap-3">
          <input className={`${input} text-center text-2xl tracking-[0.5em]`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          <input className={input} type="password" name="password" autoComplete="new-password" placeholder="New password (8+ characters)" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} />
          <Err msg={err} />
          <button className={btn} disabled={busy || code.length !== 6}>{busy ? 'Saving…' : 'Set new password'}</button>
        </form>
        <button type="button" className={link} onClick={onBack}>Back to log in</button>
      </Shell>
    );
  }
  return (
    <Shell title="Forgot password" sub="We will email you a 6-digit code.">
      <form onSubmit={send} className="flex flex-col gap-3">
        <input className={input} type="email" name="email" autoComplete="username" inputMode="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Err msg={err} />
        <button className={btn} disabled={busy}>{busy ? 'Please wait…' : 'Send code'}</button>
      </form>
      <button type="button" className={link} onClick={onBack}>Back to log in</button>
    </Shell>
  );
}

function Signup({ onLogin }: { onLogin: () => void }) {
  const [step, setStep] = useState<'form' | 'code'>('form');
  const [email, setEmail] = useState(lastEmail());
  const [pw, setPw] = useState('');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [code, setCode] = useState('');
  const other = slug === OTHER;
  const shownName = other ? name : (players.find((p) => p.slug === slug)?.name ?? '');
  const [taken, setTaken] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    void supabase!.rpc('taken_players').then(({ data }) => { if (Array.isArray(data)) setTaken(data as string[]); });
  }, []);

  const send = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (pw.length < 8) { setErr('Password needs at least 8 characters.'); return; }
    if (!slug) { setErr('Choose which player you are.'); return; }
    if (!shownName.trim()) { setErr('Enter your name.'); return; }
    setBusy(true);
    const meta = other ? { other: 'true', display_name: shownName.trim() } : { player_slug: slug, display_name: shownName.trim() };
    const { data, error } = await supabase!.auth.signUp({ email: email.trim(), password: pw, options: { data: meta } });
    setBusy(false);
    if (error) { setErr(friendly(error.message)); return; }
    // Supabase hides "already registered" by returning a user with no identities
    if (data.user && data.user.identities?.length === 0) { setErr(friendly('already registered')); return; }
    rememberEmail(email.trim());
    setStep('code');
  };
  const verify = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    const { error } = await supabase!.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'signup' });
    setBusy(false);
    if (error) setErr(friendly(error.message));
  };
  const resend = async () => {
    setErr('');
    const { error } = await supabase!.auth.resend({ type: 'signup', email: email.trim() });
    setErr(error ? friendly(error.message) : 'A new code is on its way.');
  };

  if (step === 'code') {
    return (
      <Shell title="Check your email" sub={`We sent a 6-digit code to ${email}`}>
        <form onSubmit={verify} className="flex flex-col gap-3">
          <input className={`${input} text-center text-2xl tracking-[0.5em]`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" placeholder="••••••" required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          <Err msg={err} />
          <button className={btn} disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Confirm'}</button>
        </form>
        <button type="button" className={link} onClick={resend}>Send the code again</button>
      </Shell>
    );
  }
  return (
    <Shell title="Join TST Hub" sub="Confirm your email with a 6-digit code and you are in.">
      <form onSubmit={send} className="flex flex-col gap-3" autoComplete="on">
        <label className="text-sm text-text-mid" htmlFor="player">Which player are you?</label>
        <select id="player" className={input} value={slug} onChange={(e) => setSlug(e.target.value)} required>
          <option value="">Choose your player…</option>
          {players.map((p) => <option key={p.slug} value={p.slug} disabled={taken.includes(p.slug)}>{p.name}{taken.includes(p.slug) ? ' (taken)' : ''}</option>)}
          <option value={OTHER}>Someone else (not in the squad)</option>
        </select>
        {slug && (other
          ? <input className={input} name="name" autoComplete="name" placeholder="Your name" required value={name} onChange={(e) => setName(e.target.value)} />
          : <input className={`${input} text-white/70`} name="name" aria-label="Your name" readOnly value={shownName} />)}
        <input className={input} type="email" name="email" autoComplete="username" inputMode="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={input} type="password" name="password" autoComplete="new-password" placeholder="Password (8+ characters)" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} />
        <Err msg={err} />
        <button className={btn} disabled={busy}>{busy ? 'Please wait…' : 'Send me a code'}</button>
      </form>
      <button type="button" className={link} onClick={onLogin}>Already have an account? Log in</button>
    </Shell>
  );
}

function ChoosePlayer() {
  const { refreshProfile, signOut } = useAuth();
  const [slug, setSlug] = useState('');
  const [taken, setTaken] = useState<string[]>([]);
  const [err, setErr] = useState('');
  useEffect(() => { void supabase!.rpc('taken_players').then(({ data }) => { if (Array.isArray(data)) setTaken(data as string[]); }); }, []);
  const go = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    const { error } = await supabase!.rpc('claim_player', { p_slug: slug });
    if (error) setErr(error.message); else await refreshProfile();
  };
  return (
    <Shell title="Pick your player" sub="Someone already took the one you chose. Pick again.">
      <form onSubmit={go} className="flex flex-col gap-3">
        <select className={input} value={slug} onChange={(e) => setSlug(e.target.value)} required>
          <option value="">Choose your player…</option>
          {players.map((p) => <option key={p.slug} value={p.slug} disabled={taken.includes(p.slug)}>{p.name}{taken.includes(p.slug) ? ' (taken)' : ''}</option>)}
        </select>
        <Err msg={err} />
        <button className={btn}>Confirm</button>
      </form>
      <button type="button" className={link} onClick={() => void signOut()}>Log out</button>
    </Shell>
  );
}

function Pending() {
  const { refreshProfile, signOut, profile } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <Shell title="Account on hold" sub="An admin has paused your account. Ask a club admin to turn it back on.">
      <p className="text-center text-sm text-text-mid">Signed in as {profile?.email}</p>
      <button className={btn} disabled={busy} onClick={async () => { setBusy(true); await refreshProfile(); setBusy(false); }}>{busy ? 'Checking…' : 'Check again'}</button>
      <button type="button" className={link} onClick={() => void signOut()}>Log out</button>
    </Shell>
  );
}

/** In the Android app (with Supabase keys) nobody gets past here without an approved account. The public website is never gated. */
export function AuthGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { ready, session, profile } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');

  if (!Capacitor.isNativePlatform() || !supabaseConfigured) return <>{children}</>;
  if (PUBLIC.includes(pathname)) return <>{children}</>;
  if (!ready) return <div className="fixed inset-0 z-[300] bg-black" aria-busy="true" />;
  if (!session) {
    if (mode === 'signup') return <Signup onLogin={() => setMode('login')} />;
    if (mode === 'forgot') return <Forgot onBack={() => setMode('login')} />;
    return <Login onSignup={() => setMode('signup')} onForgot={() => setMode('forgot')} />;
  }
  if (!profile) return <div className="fixed inset-0 z-[300] bg-black" aria-busy="true" />;
  if (!profile.player_slug && !profile.is_other) return <ChoosePlayer />;
  if (profile.role === 'pending') return <Pending />;
  return <>{children}</>;
}
