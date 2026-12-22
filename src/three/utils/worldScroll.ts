// Whole-page scroll progress (0..1) for ScrollWorld.
// Single source of truth = the motion layer's store (src/motion/scrollProgress.ts), which is fed by ScrollTrigger on
// every Lenis `scroll`. Until it publishes, a passive window scroll listener is the fallback (removed once live).
// No layout reads happen in the render loop: page length is cached and refreshed from a ResizeObserver.
import { scrollProgress } from '@/motion/scrollProgress';

const readWindow = (): number => {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (max <= 1) return 0;
  return Math.min(1, Math.max(0, window.scrollY / max));
};
const readScreens = (): number => Math.max(1, document.documentElement.scrollHeight / Math.max(1, window.innerHeight));

/** Returns a live reader plus a disposer. `screens()` is the cached page length in viewport heights. */
export function createWorldScroll(): { get(): number; screens(): number; dispose(): void } {
  let v = readWindow();
  let screens = readScreens();
  let storeV = scrollProgress.get();
  let storeLive = false;
  const onWin = () => { v = readWindow(); };
  const offStore = scrollProgress.subscribe((n) => {
    storeV = n;
    if (!storeLive) { storeLive = true; window.removeEventListener('scroll', onWin); }
  });
  window.addEventListener('scroll', onWin, { passive: true });
  const onResize = () => { screens = readScreens(); v = readWindow(); };
  window.addEventListener('resize', onResize, { passive: true });
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
  ro?.observe(document.documentElement);
  return {
    get: () => (storeLive && Number.isFinite(storeV) ? storeV : v),
    screens: () => screens,
    dispose: () => {
      offStore();
      window.removeEventListener('scroll', onWin);
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    },
  };
}
