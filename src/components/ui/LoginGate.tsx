// Shown instead of a form when the visitor is not logged in.
import { Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';

export function LoginGate({ what }: { what: string }) {
  const { pathname } = useLocation();
  const next = encodeURIComponent(pathname);
  return (
    <div className="glass mt-10 p-6 text-center md:p-10">
      <p className="font-display text-xl font-black uppercase text-text-hi">Log in to {what}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-text-mid">One account per person keeps the feed fair: each account can post 2 times a day.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <Link to={`/login?next=${next}`} className="btn-primary inline-flex min-h-11 items-center px-6 font-display text-sm font-bold uppercase tracking-wider">Log in</Link>
        <Link to={`/login?mode=signup&next=${next}`} className="inline-flex min-h-11 items-center rounded-full border border-white/20 px-6 font-display text-sm font-bold uppercase tracking-wider text-text-hi">Create account</Link>
      </div>
    </div>
  );
}

/** Small "posting as" line for logged-in users. */
export function PostingAs() {
  const user = useAuthStore((s) => s.user);
  return user ? <p className="text-sm text-text-mid md:col-span-2">Posting as <strong className="text-text-hi">{user.name}</strong></p> : null;
}
