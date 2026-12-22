// /verify?token=…  and  /reset?token=…  — the pages the emailed links open.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { PageMeta } from '@/components/ui/PageMeta';
import { useAuthStore } from '@/store/useAuthStore';

const field = 'glass min-h-12 w-full px-4 text-text-hi placeholder:text-text-mid focus:outline-none focus-visible:ring-2 focus-visible:ring-aura-1';
const Shell = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <main id="main" className="grid min-h-[100dvh] place-items-center px-4 pb-16 pt-28">
    <PageMeta title={title} description="Account" noindex />
    <div className="glass glass--glow w-full max-w-md p-6 text-center sm:p-8">{children}</div>
  </main>
);

export default function AuthLink() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const nav = useNavigate();
  const { verify, reset } = useAuthStore();
  const [state, setState] = useState<'working' | 'ok' | 'error'>(pathname === '/verify' ? 'working' : 'ok');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ran = useRef(false);

  useEffect(() => {
    if (pathname !== '/verify' || ran.current) return; // links are single-use: never run twice (React strict mode)
    ran.current = true;
    if (!token) { setError('This link is missing its code. Open the link from your email again.'); setState('error'); return; }
    verify(token).then(() => { setState('ok'); setTimeout(() => nav('/', { replace: true }), 2200); }).catch((e: Error) => { setError(e.message); setState('error'); });
  }, [pathname, token, verify, nav]);

  if (pathname === '/verify') {
    return (
      <Shell title="Confirm email">
        {state === 'working' ? <><p className="font-display text-xl font-black uppercase text-text-hi" aria-busy>Confirming…</p></>
          : state === 'ok' ? <><p aria-hidden className="text-5xl">✅</p><h1 className="mt-3 font-display text-2xl font-black uppercase text-text-hi">Email confirmed</h1><p className="mt-2 text-sm text-text-mid">You are logged in. Taking you home…</p></>
          : <><p aria-hidden className="text-5xl">⚠️</p><h1 className="mt-3 font-display text-2xl font-black uppercase text-text-hi">Link problem</h1><p role="alert" className="mt-2 text-sm text-text-mid">{error}</p>
            <Link to="/login" className="btn-primary mt-6 inline-flex min-h-11 items-center px-6 font-display text-sm font-bold uppercase tracking-wider">Go to log in</Link></>}
      </Shell>
    );
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const pw = String(f.get('password')), again = String(f.get('again'));
    if (pw !== again) return setError('The two passwords do not match.');
    setBusy(true); setError('');
    try { await reset(token, pw); nav('/', { replace: true }); } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  return (
    <Shell title="Choose a new password">
      <h1 className="font-display text-2xl font-black uppercase text-text-hi">Choose a new password</h1>
      <p className="mt-1 text-sm text-text-mid">You will be logged in afterwards, and other devices will be signed out.</p>
      {!token ? <p role="alert" className="mt-6 text-sm text-aura-3">This link is incomplete. <Link className="underline" to="/login">Request a new one</Link>.</p> : (
        <form onSubmit={submit} className="mt-6 grid gap-4 text-left">
          <label className="block"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-mid">New password</span>
            <input name="password" type="password" required minLength={8} maxLength={100} autoComplete="new-password" className={field} /></label>
          <label className="block"><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-mid">Repeat it</span>
            <input name="again" type="password" required minLength={8} maxLength={100} autoComplete="new-password" className={field} /></label>
          <p role="alert" aria-live="assertive" className="min-h-5 text-sm text-aura-3">{error}</p>
          <button disabled={busy} className="btn-primary min-h-12 font-display text-sm font-bold uppercase tracking-wider disabled:opacity-60">{busy ? 'Saving…' : 'Save new password'}</button>
        </form>
      )}
    </Shell>
  );
}
