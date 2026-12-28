import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/** Non-hook getter for use in GSAP/R3F callbacks, event handlers and module code. */
/** The in-app Settings switch (saved as aura.reduce=1) forces reduced motion regardless of the phone setting. */
export function getReducedMotion(): boolean {
  try { if (localStorage.getItem('aura.reduce') === '1') return true; } catch { /* storage unavailable */ }
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(getReducedMotion);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

export default useReducedMotion;
