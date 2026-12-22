// Achievements timeline (§5.4): a vertical line draws itself with the scroll and each milestone
// node lights up as it crosses the viewport centre-ish line (Ignite + a one-shot Surge ring).
// Markup contract (all optional beyond line + nodes):
//   line   absolutely positioned, full height of the timeline, `transform-origin: top` is set here.
//   node   each milestone element. Inside it: [data-tl="dot"] (the light, defaults to the node),
//          [data-tl="card"] (content that slides in from the side; data-side="l|r" picks direction).
// Everything is transform / opacity / filter. Scrubbed: the line retracts when scrolling back up and
// nodes dim again (the whole thing is a scrubbed section, so it is allowed to re-trigger).
// Reduced: line is fully drawn, nodes fade in once, no scrub.
import { gsap, ScrollTrigger, refreshSoon, scrubAmount } from '../gsapSetup';
import { surge } from '../primitives/surge';
import { dur, ease, easeScrub, fx, fxScroll, fxTimeline } from '../tokens';
import type { Killable } from './types';

export interface TimelineDrawOptions {
  line: HTMLElement;
  nodes: ReadonlyArray<HTMLElement | null>;
  /** Element whose extent the line spans (default: the line's parent). */
  container?: HTMLElement | null;
  reduced?: boolean;
}

export function timelineDraw({ line, nodes: rawNodes, container, reduced }: TimelineDrawOptions): Killable {
  const nodes = rawNodes.filter(Boolean) as HTMLElement[];
  const host = container ?? line.parentElement ?? line;
  const dotOf = (n: HTMLElement) => n.querySelector<HTMLElement>('[data-tl="dot"]') ?? n;
  const cardOf = (n: HTMLElement) => n.querySelector<HTMLElement>('[data-tl="card"]');
  const lit = new WeakSet<HTMLElement>();
  const rings: Array<{ kill: () => void }> = [];
  const tls = new Map<HTMLElement, gsap.core.Timeline>();

  const ctx = gsap.context(() => {
    if (reduced) {
      gsap.set(line, { scaleY: 1, transformOrigin: 'top center' });
      nodes.forEach((n) => {
        gsap.fromTo(
          n,
          { opacity: 0 },
          { opacity: 1, duration: fx.reducedFade, ease: ease.aura, scrollTrigger: { trigger: n, start: fxScroll.revealStart, once: true } },
        );
      });
      return;
    }

    // --- the line: progress = how far the viewport centre has travelled through the timeline ---
    gsap.set(line, { scaleY: 0, transformOrigin: 'top center' });
    gsap.to(line, {
      scaleY: 1,
      ease: easeScrub,
      scrollTrigger: { trigger: host, start: 'top center', end: 'bottom center', scrub: scrubAmount() },
    });

    // --- nodes ---
    nodes.forEach((n) => {
      const dot = dotOf(n);
      const card = cardOf(n);
      const shift = (card?.dataset.side === 'l' ? -1 : 1) * fxTimeline.cardShift;
      gsap.set(dot, { opacity: fxTimeline.nodeOpacity, filter: `brightness(${fxTimeline.nodeBrightness})` });
      if (card) gsap.set(card, { opacity: 0, x: shift });

      const light = () => {
        tls.get(n)?.kill();
        tls.set(
          n,
          gsap
            .timeline()
            .to(dot, { opacity: 1, filter: `brightness(${fx.ignite.peak})`, duration: dur.ui, ease: ease.aura })
            .to(dot, { filter: 'brightness(1)', duration: dur.reveal, ease: ease.aura }),
        );
        if (card) gsap.to(card, { opacity: 1, x: 0, duration: dur.reveal, ease: ease.aura, overwrite: 'auto' });
        if (!lit.has(n)) {
          lit.add(n); // the shockwave only fires the first time (everything else re-triggers with the scrub)
          rings.push(surge(dot, { size: fxTimeline.ringSize, noFlash: true, sound: false }));
        }
      };
      const dim = () => {
        tls.get(n)?.kill();
        gsap.to(dot, { opacity: fxTimeline.nodeOpacity, filter: `brightness(${fxTimeline.nodeBrightness})`, duration: dur.ui, ease: ease.aura, overwrite: 'auto' });
        if (card) gsap.to(card, { opacity: 0, x: shift, duration: dur.ui, ease: ease.aura, overwrite: 'auto' });
      };
      ScrollTrigger.create({ trigger: n, start: fxTimeline.nodeStart, onEnter: light, onLeaveBack: dim });
    });
  }, host);

  return {
    kill: () => {
      rings.forEach((r) => r.kill());
      tls.forEach((t) => t.kill());
      ctx.revert();
      const all = [line, ...nodes.flatMap((n) => [dotOf(n), cardOf(n)].filter(Boolean) as HTMLElement[])];
      gsap.killTweensOf(all);
      gsap.set(all, { clearProps: 'transform,opacity,filter' });
      refreshSoon();
    },
  };
}
