// Light route transition (replaces the heavy full-screen "Aura Wipe"): an instant, GPU-only page
// fade/rise (see .route-in in credit.css, applied in App.tsx) plus a thin aura line that sweeps the top
// edge. No overlay, no blur, no whole-page opacity tween, so link clicks respond immediately.
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { scrollToTopNow } from '@/hooks/useLenis';

const EVT = 'aura:wipe-navigate';

/** Programmatic navigation. Safe to call from anywhere. */
export function wipeNavigate(to: string) {
  window.dispatchEvent(new CustomEvent<string>(EVT, { detail: to }));
}

export function PageTransition() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const on = (e: Event) => navigate((e as CustomEvent<string>).detail);
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, [navigate]);

  useEffect(() => {
    scrollToTopNow();
  }, [pathname]);

  return <div key={pathname + search} aria-hidden="true" className="nav-line" />;
}

export default PageTransition;
