// Manifesto (§4.3): pinned, scrubbed word-by-word light-up. Words rest at opacity .12 and rise
// to 1; a sibling glow layer (static --glow-text text-shadow, animated by opacity only) gives
// lit words their faint aura halo, so the DOM rule (transform/opacity/filter) holds.
import { splitElement } from '@/lib/splitText';
import { gsap, refreshSoon, scrubAmount } from '../gsapSetup';
import { isMobileTier } from '../device';
import { ease, fx, fxScroll } from '../tokens';
import type { Killable } from './types';

export interface ManifestoOptions {
  /** Pinned section. */
  section: HTMLElement;
  /** Element whose text is split into words. */
  text: HTMLElement;
  reduced?: boolean;
}

export function manifesto({ section, text, reduced }: ManifestoOptions): Killable {
  const split = splitElement(text, 'words');
  const words = split.words;
  const base: HTMLElement[] = [];
  const glows: HTMLElement[] = [];
  text.style.setProperty('--c', 'var(--aura-1)');

  words.forEach((w) => {
    const label = w.textContent ?? '';
    w.style.position = 'relative';
    w.textContent = '';
    const b = document.createElement('span');
    b.textContent = label;
    b.style.display = 'inline-block';
    const g = document.createElement('span');
    g.textContent = label;
    g.setAttribute('aria-hidden', 'true');
    g.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;color:transparent;text-shadow:var(--glow-text);';
    w.append(b, g);
    base.push(b);
    glows.push(g);
  });

  const ctx = gsap.context(() => {
    if (reduced || isMobileTier()) {
      gsap.set(base, { opacity: 1 });
      gsap.set(glows, { opacity: 0 });
      gsap.fromTo(
        text,
        { opacity: 0 },
        { opacity: 1, duration: fx.reducedFade, ease: ease.aura, scrollTrigger: { trigger: section, start: fxScroll.revealStart, once: true } },
      );
      return;
    }
    gsap.set(base, { opacity: fxScroll.manifestoDim });
    gsap.set(glows, { opacity: 0 });
    const pin = Math.max(fxScroll.manifestoMinPin, Math.ceil(words.length / 10) * fxScroll.manifestoPinPer10Words);
    const tl = gsap.timeline({
      defaults: { ease: ease.aura },
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: `+=${pin}%`,
        pin: true,
        scrub: scrubAmount(),
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
    });
    // Each word occupies a slice of the scrub; slices overlap so the light travels like a wave.
    const slice = fxScroll.span / words.length;
    words.forEach((_, i) => {
      const at = i * slice;
      tl.to(base[i], { opacity: 1, duration: slice * 3, ease: ease.aura }, at);
      tl.to(glows[i], { opacity: 1, duration: slice * 2, ease: ease.aura }, at);
      // Trailing words keep a lingering ember rather than a dead edge.
      tl.to(glows[i], { opacity: 0.45, duration: slice * 6, ease: ease.aura }, at + slice * 2);
    });
    // Tiny hold at the end so the finished statement rests before unpinning.
    tl.to({}, { duration: fxScroll.span * 0.1 });
  }, section);

  return {
    kill: () => {
      ctx.revert();
      split.revert();
      refreshSoon();
    },
  };
}
