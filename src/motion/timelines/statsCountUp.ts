// Stats count-up (§4.5): [data-count] numbers climb 0 -> value in 1.6s power3.out, once, when in view.
import { gsap, ScrollTrigger } from '../gsapSetup';
import { dur, durFx, ease, fx, fxScroll } from '../tokens';
import type { Killable } from './types';

export interface CountUpOptions {
  start?: string;
  reduced?: boolean;
  /** Delay between successive counters in a group (seconds). */
  stagger?: number;
}

const format = (el: HTMLElement, n: number) => {
  const pad = Number(el.dataset.pad ?? 0);
  const suffix = el.dataset.suffix ?? '';
  return `${String(Math.round(n)).padStart(pad, '0')}${suffix}`;
};

/** Count up every `[data-count]` inside (or equal to) `root`, once. */
export function statsCountUp(root: Element, opts: CountUpOptions = {}): Killable {
  const els = Array.from(root.matches('[data-count]') ? [root] : root.querySelectorAll('[data-count]')).filter(
    (e): e is HTMLElement => e instanceof HTMLElement && e.dataset.counted !== '1',
  );
  if (!els.length) return { kill: () => undefined };

  const target = (el: HTMLElement) => Number(el.dataset.count ?? 0) || 0;
  const ctx = gsap.context(() => {
    if (opts.reduced) {
      els.forEach((el) => {
        el.textContent = format(el, target(el));
        el.dataset.counted = '1';
      });
      gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: fx.reducedFade, ease: ease.aura, scrollTrigger: { trigger: root, start: opts.start ?? fxScroll.revealStart, once: true } });
      return;
    }
    els.forEach((el) => {
      el.textContent = format(el, 0);
    });
    ScrollTrigger.create({
      trigger: root,
      start: opts.start ?? fxScroll.revealStart,
      once: true,
      onEnter: () => {
        els.forEach((el, i) => {
          el.dataset.counted = '1';
          const n = { v: 0 };
          gsap.to(n, {
            v: target(el),
            duration: durFx.count,
            delay: i * (opts.stagger ?? 0.08),
            ease: ease.aura,
            onUpdate: () => {
              el.textContent = format(el, n.v);
            },
            onComplete: () => {
              el.textContent = format(el, target(el));
              // landing pulse: the finished number flares once, then settles (filter only)
              gsap
                .timeline({ onComplete: () => void gsap.set(el, { clearProps: 'filter' }) })
                .to(el, { filter: `brightness(${fx.ignite.peak})`, duration: dur.micro, ease: ease.aura })
                .to(el, { filter: 'brightness(1)', duration: dur.ui, ease: ease.breathe });
            },
          });
        });
      },
    });
  }, root);

  return {
    kill: () => {
      ctx.revert();
      els.forEach((el) => {
        el.textContent = format(el, target(el));
        delete el.dataset.counted;
      });
    },
  };
}
