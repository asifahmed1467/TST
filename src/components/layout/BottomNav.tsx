import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { appMode } from '@/app/mode';
import { useAuth } from '@/app/auth/AuthContext';

const ico = (d: string) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const TABS = [
  { to: '/', label: 'Home', icon: ico('M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10') },
  { to: '/squad', label: 'Squad', icon: ico('M17 20v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2M10 10a4 4 0 100-8 4 4 0 000 8zM21 20v-2a4 4 0 00-3-3.9M16 2.1a4 4 0 010 7.8') },
  { to: '/club', label: 'Club', icon: ico('M4 20V10M10 20V4M16 20v-7M22 20H2') },
  { to: '/memories', label: 'Memories', icon: ico('M4 6h16v12H4zM4 15l5-4 4 3 3-2 4 3M9 9.5h.01') },
] as const;
const APP_TABS = [
  TABS[0], TABS[1],
  { to: '/add-stats', label: 'Add', icon: ico('M12 5v14M5 12h14'), center: true },
  { to: '/friendly', label: 'Friendly', icon: ico('M4 20V10M10 20V4M16 20v-7M22 20H2') },
] as const;
const APP_MORE = [
  { to: '/club', label: 'Club' }, { to: '/community', label: 'Community' }, { to: '/memories', label: 'Memories' },
  { to: '/tactics', label: 'Tactics' }, { to: '/trophies', label: 'Trophies' },
  { to: '/join', label: 'Join' }, { to: '/settings', label: 'Settings' },
] as const;
const MORE = [
  { to: '/tactics', label: 'Tactics' },
  { to: '/trophies', label: 'Trophies' },
  { to: '/join', label: 'Join' },
  { to: '/settings', label: 'Settings' },
] as const;

/** App-style bottom bar for phones. Hidden from md up, where the top navbar is used. */
export function BottomNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [pathname]);
  useEffect(() => {
    if (!more) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMore(false); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [more]);
  const { profile } = useAuth();
  const member = appMode && !!profile && profile.role !== 'pending';
  const tabs: readonly { to: string; label: string; icon: JSX.Element; center?: boolean }[] = member ? APP_TABS : TABS;
  const moreList: readonly { to: string; label: string }[] = member ? (profile?.role === 'admin' ? [...APP_MORE, { to: '/admin', label: 'Admin' }] : APP_MORE) : MORE;
  const moreActive = moreList.some((m) => pathname.startsWith(m.to));
  const item = 'relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[0.7rem] font-semibold tracking-wide active:scale-95';

  return (
    <>
      <AnimatePresence>
        {more && (
          <motion.div role="dialog" aria-label="More" className="fixed inset-0 z-[84] md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMore(false)}>
            <div className="absolute inset-0 bg-black/60" />
            <motion.ul
              className="absolute inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] rounded-3xl border border-white/15 bg-[#0b0716] p-2 shadow-[0_0_40px_rgba(124,58,237,0.4)]"
              initial={{ y: 30, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 20, opacity: 0 }}
              transition={{ duration: 0.25 }} onClick={(e) => e.stopPropagation()}
            >
              {moreList.map((m) => (
                <li key={m.to}>
                  <button type="button" onClick={() => navigate(m.to)} className="flex min-h-14 w-full items-center justify-between rounded-2xl px-5 font-display text-lg font-bold uppercase tracking-[0.12em] text-white active:bg-white/10">
                    {m.label}<span aria-hidden className="text-[color:var(--aura-2)]">→</span>
                  </button>
                </li>
              ))}
            </motion.ul>
          </motion.div>
        )}
      </AnimatePresence>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-[85] border-t border-white/10 bg-[#07040f]/95 pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="mx-auto flex max-w-lg items-stretch px-1">
          {tabs.map((t) => (
            <li key={t.to} className="flex flex-1">
              <NavLink to={t.to} end={t.to === '/'} className={({ isActive }) => `${item} ${isActive ? 'text-white' : 'text-white/55'}`}>
                {({ isActive }) => (
                  <>
                    {isActive && !t.center && <motion.span layoutId="tab-pill" className="absolute inset-x-3 top-1 h-9 rounded-2xl bg-[linear-gradient(90deg,rgba(124,58,237,0.55),rgba(6,182,212,0.4))] shadow-[0_0_18px_rgba(124,58,237,0.55)]" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
                    {t.center
                      ? <span className="relative -mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-[linear-gradient(135deg,#7c3aed,#06b6d4)] text-white shadow-[0_0_20px_rgba(124,58,237,0.7)]">{t.icon}</span>
                      : <span className="relative">{t.icon}</span>}
                    <span className="relative">{t.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
          <li className="flex flex-1">
            <button type="button" aria-expanded={more} aria-label="More" onClick={() => setMore((v) => !v)} className={`${item} ${more || moreActive ? 'text-white' : 'text-white/55'}`}>
              {(more || moreActive) && <span className="absolute inset-x-3 top-1 h-9 rounded-2xl bg-white/10" />}
              <span className="relative">{ico('M5 12h.01M12 12h.01M19 12h.01')}</span><span className="relative">More</span>
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
