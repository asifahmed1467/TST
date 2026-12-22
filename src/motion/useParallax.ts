// Scroll / pointer parallax for a DOM element. Transform-only; static under reduced motion.
import { useEffect, useRef, type RefObject } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { easeScrub } from './tokens';
import { gsap, refreshSoon, scrubAmount, scrubSeconds } from './gsapSetup';

export interface ParallaxOptions {
  /** Pixels travelled over the trigger's scroll range (negative moves up). Default 0 (scroll off). */
  distance?: number;
  /** Pointer drift in px at the viewport edge (0 disables). Default 0. */
  pointer?: number;
  /** Scroll range owner. Defaults to the target element. */
  trigger?: RefObject<Element | null>;
  start?: string;
  end?: string;
  axis?: 'x' | 'y';
}

export function useParallax(target: RefObject<HTMLElement | null>, opts: ParallaxOptions = {}) {
  const reduced = useReducedMotion();
  const o = useRef(opts);
  o.current = opts;
  const { distance = 0, pointer = 0 } = opts;

  useEffect(() => {
    const el = target.current;
    if (!el || reduced || (!distance && !pointer)) return;
    const { trigger, start = 'top top', end = 'bottom top', axis = 'y' } = o.current;
    const ctx = gsap.context(() => {
      if (distance) {
        gsap.fromTo(
          el,
          { [axis]: 0 },
          {
            [axis]: distance,
            ease: easeScrub,
            scrollTrigger: { trigger: trigger?.current ?? el, start, end, scrub: scrubAmount() },
          },
        );
      }
    }, el);
    let onMove: ((e: PointerEvent) => void) | undefined;
    if (pointer) {
      const qx = gsap.quickTo(el, 'xPercent', { duration: scrubSeconds(), ease: easeScrub });
      const qy = gsap.quickTo(el, 'yPercent', { duration: scrubSeconds(), ease: easeScrub });
      onMove = (e) => {
        qx(((e.clientX / window.innerWidth - 0.5) * 2 * pointer) / Math.max(el.offsetWidth, 1) * 100);
        qy(((e.clientY / window.innerHeight - 0.5) * 2 * pointer) / Math.max(el.offsetHeight, 1) * 100);
      };
      window.addEventListener('pointermove', onMove, { passive: true });
    }
    return () => {
      if (onMove) window.removeEventListener('pointermove', onMove);
      ctx.revert();
      refreshSoon();
    };
  }, [target, reduced, distance, pointer]);
}
