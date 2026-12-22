// Section choreography for any page's <main>: heading ignite (staggered), scroll parallax on
// headings + decor layers, teaser stage rise, [data-stagger] groups, and the section aura flash.
// Pure DOM discovery (no markup contract needed): the UI engineer may opt in/out with data attributes.
//   data-aura-skip        section is left alone (Hero / Manifesto are skipped automatically)
//   data-stagger          children ignite one after another
//   data-parallax="-12"   element drifts that many yPercent over the section's pass (desktop only)
// Mobile tier: no parallax, no blur, no stagger groups beyond the first 6 children, single flash line.
import { gsap, ScrollTrigger, refreshSoon } from '../gsapSetup';
import { dur, ease, easeScrub, fx, fxCinema, stagger } from '../tokens';
import { flashAura } from './AuraAmbient';
import type { Killable } from '../timelines/types';

export interface SectionChoreographyOptions {
  reduced?: boolean;
  mobile?: boolean;
  /** Heading / stage / parallax choreography (Home). Other pages get the flash only. */
  full?: boolean;
}

const SKIP = '[data-aura-skip], #manifesto, [aria-labelledby="hero-title"]';

export function sectionChoreography(main: Element, o: SectionChoreographyOptions = {}): Killable {
  const { reduced = false, mobile = false, full = true } = o;
  const sections = Array.from(main.querySelectorAll<HTMLElement>('section')).filter((s) => !s.matches(SKIP) && !s.closest(SKIP));
  if (!sections.length) return { kill: () => undefined };

  const ctx = gsap.context(() => {
    sections.forEach((sec, idx) => {
      // 1. Section transition flash: a beam of light as the section's top edge crosses the flash line.
      if (!reduced && idx > 0) {
        ScrollTrigger.create({
          trigger: sec,
          start: fxCinema.flashLine,
          onEnter: () => flashAura(window.innerHeight * 0.72),
          onEnterBack: () => flashAura(window.innerHeight * 0.28, 0.7),
        });
      }
      if (!full) return;

      // 2. Heading parts ignite one after another (eyebrow -> title -> lead).
      const eyebrow = sec.querySelector<HTMLElement>('.eyebrow');
      const title = sec.querySelector<HTMLElement>('h2.section-h2');
      const lead = title?.parentElement?.querySelector<HTMLElement>(':scope > p:not(.eyebrow)') ?? null;
      const owned = !!sec.querySelector('[data-spot]'); // Spotlight animates its own text
      const parts = (owned ? [] : [eyebrow, title, lead]).filter((e): e is HTMLElement => !!e && !e.classList.contains('sr-only'));
      const start = { trigger: sec, start: fxCinema.revealStart, once: true };
      if (parts.length) {
        if (reduced) {
          gsap.fromTo(parts, { opacity: 0 }, { opacity: 1, duration: fx.reducedFade, ease: ease.aura, scrollTrigger: start });
        } else {
          gsap.fromTo(
            parts,
            { y: fxCinema.headShift, opacity: 0, ...(mobile ? {} : { filter: `blur(${fx.ignite.blurPx}px)` }) },
            {
              y: 0,
              opacity: 1,
              ...(mobile ? {} : { filter: 'blur(0px)' }),
              duration: dur.reveal,
              ease: ease.aura,
              stagger: stagger.words * 2,
              clearProps: mobile ? 'opacity' : 'opacity,filter', // never clear transform: parallax shares it
              scrollTrigger: start,
            },
          );
        }
      }

      // 3. Teaser stages rise out of the dark.
      const stages = Array.from(sec.querySelectorAll<HTMLElement>('.teaser-pitch, .teaser-trophy'));
      if (stages.length) {
        if (reduced) gsap.fromTo(stages, { opacity: 0 }, { opacity: 1, duration: fx.reducedFade, ease: ease.aura, scrollTrigger: start });
        else
          gsap.fromTo(
            stages,
            { yPercent: 8, opacity: 0 },
            { yPercent: 0, opacity: 1, duration: dur.cinematic, ease: ease.surge, stagger: stagger.cards, scrollTrigger: start },
          );
      }

      // 4. Opt-in staggered groups.
      sec.querySelectorAll<HTMLElement>('[data-stagger]').forEach((group) => {
        const kids = Array.from(group.children).slice(0, mobile ? 6 : 24) as HTMLElement[];
        if (!kids.length) return;
        if (reduced) gsap.fromTo(kids, { opacity: 0 }, { opacity: 1, duration: fx.reducedFade, ease: ease.aura, scrollTrigger: { ...start, trigger: group } });
        else
          gsap.fromTo(
            kids,
            { y: fx.ignite.y, opacity: 0 },
            { y: 0, opacity: 1, duration: dur.reveal, ease: ease.aura, stagger: stagger.cards, clearProps: 'transform,opacity', scrollTrigger: { ...start, trigger: group } },
          );
      });

      // 5. Parallax (desktop, motion allowed): heading parts + partial decor layers drift at different depths.
      if (reduced || mobile) return;
      const pass = { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: true } as const;
      const par = (els: Element[], pct: number) => {
        if (els.length) gsap.fromTo(els, { yPercent: -pct / 2 }, { yPercent: pct / 2, ease: easeScrub, scrollTrigger: pass });
      };
      // PERF: per-heading parallax scrubs (3 ScrollTriggers per section) removed; the depth-enter + ignite carry the motion.

      const sr = sec.getBoundingClientRect();
      let depth = 0;
      Array.from(sec.children).forEach((child) => {
        if (!(child instanceof HTMLElement)) return;
        const explicit = child.dataset.parallax;
        const decor = child.getAttribute('aria-hidden') === 'true' || child.hasAttribute('aria-hidden');
        if (explicit === undefined && !decor) return;
        const r = child.getBoundingClientRect();
        // Full-bleed layers would expose their edge while moving: only partial decor drifts.
        if (explicit === undefined && (r.height > sr.height * 0.85 || r.width > sr.width * 0.98)) return;
        const pct = explicit !== undefined ? Number(explicit) || 0 : fxCinema.layerDepth[depth++ % fxCinema.layerDepth.length];
        par([child], Math.abs(pct) * 2 * Math.sign(pct || -1));
      });
    });
  }, main);

  return {
    kill: () => {
      ctx.revert();
      refreshSoon();
    },
  };
}
