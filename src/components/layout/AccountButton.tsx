// Navbar account control: "Log in" when signed out; initial-avatar menu (Admin, Log out) when signed in.
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';

export function AccountButton({ compact = false }: { compact?: boolean }) {
  const { user, ready, logout } = useAuthStore();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', esc); };
  }, [open]);

  if (!ready) return <span className="block h-11 w-[5.25rem]" aria-hidden />; // same size as the Log in button, so nothing shifts when it appears
  if (!user) {
    return (
      <Link to={`/login?next=${encodeURIComponent(pathname)}`} className="inline-flex min-h-11 items-center rounded-full border border-white/15 px-4 font-display text-xs font-bold uppercase tracking-wider text-text-hi transition-colors hover:border-white/40">
        {compact ? 'Log in' : 'Log in'}
      </Link>
    );
  }
  const item = 'flex min-h-11 w-full items-center px-4 text-left text-sm text-text-hi hover:bg-white/10';
  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`Account menu for ${user.name}`} onClick={() => setOpen((o) => !o)}
        className="grid h-11 w-11 place-items-center rounded-full border border-white/20 font-display text-sm font-black text-void"
        style={{ background: 'var(--grad-plasma)' }}>
        {user.name.trim().charAt(0).toUpperCase()}
      </button>
      {open ? (
        <div role="menu" className="glass glass--blur absolute right-0 top-[calc(100%+8px)] z-[120] w-56 overflow-hidden py-1">
          <p className="truncate px-4 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-text-mid">{user.name}{user.role === 'admin' ? ' · admin' : ''}</p>
          <Link role="menuitem" to="/account" className={item}>My account</Link>
          <Link role="menuitem" to="/news" className={item}>Post news</Link>
          <Link role="menuitem" to="/submit-stats" className={item}>Add match stats</Link>
          {user.role === 'admin' ? <Link role="menuitem" to="/admin" className={`${item} font-bold text-aura-1`}>Admin console</Link> : null}
          <button role="menuitem" type="button" className={`${item} border-t border-white/10`} onClick={() => { setOpen(false); void logout().then(() => nav('/')); }}>Log out</button>
        </div>
      ) : null}
    </div>
  );
}
