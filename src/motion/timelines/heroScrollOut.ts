// Hero scroll-out (§4.2): camera dollies into the sphere, sphere grows and dissolves into the
// next section; the HTML overlay lifts and fades. ScrollTrigger scrub; no scrub when reduced.
import { gsap, ScrollTrigger, scrubAmount } from '../gsapSetup';
import { ease, fx, fxScroll } from '../tokens';
import type { HeroSceneLike, Killable } from './types';

export interface HeroScrollOutOptions {
  section: Element;
  /** HTML overlay (title, CTAs, scroll hint). */
  overlay?: Element | Element[] | null;
  /** Resolved lazily - the scene is a lazy chunk and mounts after the section. */
  getScene: () => HeroSceneLike | null;
  reduced?: boolean;
}

export function heroScrollOut({ section, overlay, getScene, reduced }: HeroScrollOutOptions): Killable {
  const ctx = gsap.context(() => {
    const targets = overlay ?? [];
    if (reduced) {
      // Opacity-only, toggled once - no scrub, no dolly.
      ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: 'bottom top',
        onUpdate: (self) => {
          const hide = self.progress > 0.35;
          gsap.to(targets, { opacity: hide ? 0 : 1, duration: fx.reducedFade, ease: ease.aura, overwrite: true });
        },
      });
      return;
    }
    const p = { v: 0 };
    const tl = gsap.timeline({
      defaults: { ease: ease.glide },
      scrollTrigger: { trigger: section, start: 'top top', end: 'bottom top', scrub: scrubAmount(), invalidateOnRefresh: true },
    });
    tl.to(
      p,
      {
        v: 1,
        duration: fxScroll.span,
        ease: ease.glide,
        onUpdate: () => getScene()?.setScrollProgress(p.v),
      },
      0,
    );
    tl.to(targets, { opacity: 0, yPercent: fxScroll.heroRisePct, duration: fxScroll.span * fxScroll.heroFadeAt, ease: ease.aura }, 0);
  }, section);
  return {
    kill: () => {
      getScene()?.setScrollProgress(0);
      ctx.revert();
    },
  };
}
