// Scroll-driven 3D section choreography (Home, phones + desktop). Every section (except the pinned
// Hero / Manifesto) enters like a card flipping up out of the void: scrubbed rotateX + translateZ + y
// with its own perspective, children stagger in depth, and the content plane keeps a subtle depth
// drift while it passes. Transform / opacity only; will-change only while a section is near the
// viewport; once fully entered the section's own transform is cleared (crisp text, no stacking cost).
// Reduced motion: the caller does not build this at all (static sections, no pin).
import { gsap, ScrollTrigger, scrubAmount } from '../gsapSetup';
import { easeScrub, fxDepth } from '../tokens';
import type { Killable } from '../timelines/types';

const SKIP = '[data-aura-skip], #manifesto, [aria-labelledby="hero-title"]';

export function depthSections(main: Element): Killable {
  const sections = Array.from(main.querySelectorAll<HTMLElement>('section')).filter((s) => !s.matches(SKIP) && !s.closest(SKIP));
  if (!sections.length) return { kill: () => undefined };
  const { enter, child } = fxDepth;

  const ctx = gsap.context(() => {
    sections.forEach((sec) => {
      const inner = (Array.from(sec.children).find((c) => c instanceof HTMLElement && !c.matches('[aria-hidden="true"]')) as HTMLElement | undefined) ?? null;
      const kids = inner ? (Array.from(inner.children).slice(0, child.max) as HTMLElement[]) : [];

      // 1. Enter: the section plane rises from depth, hinged on its top edge.
      const tl = gsap.timeline({
        defaults: { ease: easeScrub },
        scrollTrigger: {
          trigger: sec,
          start: enter.start,
          end: enter.end,
          scrub: scrubAmount(),
          invalidateOnRefresh: true,
          onToggle: (self) => {
            sec.style.willChange = self.isActive ? 'transform, opacity' : 'auto';
          },
          onLeave: () => {
            gsap.set(sec, { clearProps: 'transform,opacity,willChange' });
            gsap.set(kids, { clearProps: 'transform' });
          },
        },
      });
      tl.fromTo(
        sec,
        { rotationX: enter.rotX, z: enter.z, y: enter.y, opacity: 0, transformPerspective: enter.perspective, transformOrigin: '50% 0%' },
        { rotationX: 0, z: 0, y: 0, opacity: 1, duration: 1 },
        0,
      );
      // 2. Children stagger in depth inside the same scrub.
      if (kids.length) {
        tl.fromTo(
          kids,
          { y: child.y },
          { y: 0, duration: 0.8, stagger: child.stagger },
          0.2,
        );
      }

      // PERF: the continuous 3D drift of the content plane was removed (a 2nd scrub + a huge 3D-rotated layer per section).
    });
  }, main);

  return {
    kill: () => {
      ctx.revert();
      ScrollTrigger.getAll().forEach((st) => {
        const t = st.trigger;
        if (t && !t.isConnected) st.kill();
      });
    },
  };
}
