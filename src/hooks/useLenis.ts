// Lenis smooth scroll <-> GSAP ticker <-> ScrollTrigger, plus the page-level cinematic layer
// (section choreography + card tilt). Mount once (App does).
//   Touch devices: NO Lenis (native momentum scroll, zero per-frame JS), no tilt, no pointer effects.
//   Resize: ScrollTrigger's own resize hook is replaced by ONE debounced refresh on width change.
//   Route change: stale triggers are killed and the page choreography is rebuilt once the new <main> paints.
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Lenis from 'lenis';
import { initAudioSync } from '@/lib/audio';
import { installCardTilt } from '@/motion/cinema/tilt';
import { sectionChoreography } from '@/motion/cinema/sections';
import { depthSections } from '@/motion/cinema/depthSections';
import { mobileReveal } from '@/motion/cinema/mobileReveal';
import { isMobileTier, isTouch } from '@/motion/device';
import { fx } from '@/motion/tokens';
import { gsap, ScrollTrigger, refreshSoon } from '@/motion/gsapSetup';

let instance: Lenis | null = null;
/** Current Lenis instance (null on touch devices, when reduced-motion, or not mounted). */
export const getLenis = () => instance;

/** Instantly jump to top (works with or without Lenis). */
export function scrollToTopNow() {
  if (instance) instance.scrollTo(0, { immediate: true, force: true });
  window.scrollTo(0, 0);
  ScrollTrigger.clearScrollMemory?.();
}

export function useLenis(): void {
  const { pathname } = useLocation();

  useEffect(() => {
    const stopAudio = initAudioSync();
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let tick: ((t: number) => void) | null = null;

    // We own refreshing: GSAP's default also listens to `resize`, which would double-refresh.
    ScrollTrigger.config({ autoRefreshEvents: 'visibilitychange,DOMContentLoaded,load' });
    let lastW = window.innerWidth;
    let resizeId = 0;
    const onResize = () => {
      window.clearTimeout(resizeId);
      resizeId = window.setTimeout(() => {
        // Mobile URL-bar show/hide changes only the height: never worth a re-measure.
        if (window.innerWidth === lastW && isMobileTier()) return;
        lastW = window.innerWidth;
        refreshSoon();
      }, 200);
    };
    window.addEventListener('resize', onResize, { passive: true });

    const destroy = () => {
      if (tick) gsap.ticker.remove(tick);
      tick = null;
      instance?.destroy();
      instance = null;
    };
    const create = () => {
      if (instance || mq.matches || isTouch()) return;
      const lenis = new Lenis({ lerp: fx.lenis.lerp, smoothWheel: true, syncTouch: false, autoRaf: false });
      lenis.on('scroll', ScrollTrigger.update);
      tick = (t: number) => lenis.raf(t * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      instance = lenis;
      refreshSoon();
    };
    const onChange = () => {
      if (mq.matches) destroy();
      else create();
    };
    create();
    mq.addEventListener('change', onChange);
    const stopTilt = mq.matches ? () => undefined : installCardTilt();
    return () => {
      mq.removeEventListener('change', onChange);
      window.removeEventListener('resize', onResize);
      window.clearTimeout(resizeId);
      stopTilt();
      destroy();
      stopAudio();
    };
  }, []);

  // Route change: drop triggers whose trigger element left the DOM, rebuild the page choreography.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let kill: (() => void) | null = null;
    let raf = 0;
    let tries = 0;
    let cancelled = false;

    const build = () => {
      kill?.();
      kill = null;
      const main = document.querySelector('main');
      if (!main) return;
      if (isMobileTier() && !mq.matches) {
        // Phones: no pins, no scrubbed 3D, no section flashes. One quiet reveal per section.
        const m = mobileReveal(main);
        kill = () => m.kill();
        return;
      }
      const a = sectionChoreography(main, { reduced: mq.matches, mobile: isMobileTier(), full: pathname === '/' });
      // 3D depth entrance + drift for every Home section (static when reduced motion).
      const b = pathname === '/' && !mq.matches ? depthSections(main) : null;
      kill = () => {
        b?.kill();
        a.kill();
      };
    };
    // Wait for the lazy route + its sections to exist (<= ~3s), then build once.
    const wait = () => {
      if (cancelled) return;
      const main = document.querySelector('main');
      const ready = main && main.querySelector('section') && !document.querySelector('[aria-busy="true"]');
      if (ready || ++tries > 180) {
        ScrollTrigger.getAll().forEach((st) => {
          const t = st.trigger;
          if (t && !t.isConnected) st.kill();
        });
        build();
        refreshSoon();
        return;
      }
      raf = requestAnimationFrame(wait);
    };
    raf = requestAnimationFrame(wait);
    const onMq = () => {
      if (!cancelled) build();
    };
    mq.addEventListener('change', onMq);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      mq.removeEventListener('change', onMq);
      kill?.();
    };
  }, [pathname]);
}

export default useLenis;
