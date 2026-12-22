// Spotlight (§4.6): photo rises from below with a light burst, text slides in staggered. Once.
// Markup hooks (data attributes, all optional):
//   [data-spot="photo"]  the portrait wrapper        [data-spot="burst"]  a radial-gradient glow layer
//   [data-spot="text"]   children are staggered      [data-spot="stat"]   headline stats
import { playSound } from '@/lib/audio';
import { gsap } from '../gsapSetup';
import { dur, ease, fx, fxScroll, stagger } from '../tokens';
import type { Killable } from './types';

export interface SpotlightOptions {
  root: Element;
  reduced?: boolean;
  start?: string;
}

export function spotlightReveal({ root, reduced, start }: SpotlightOptions): Killable {
  const q = (k: string) => Array.from(root.querySelectorAll(`[data-spot="${k}"]`));
  const photo = q('photo');
  const burst = q('burst');
  const text = q('text').flatMap((t) => (t.children.length ? Array.from(t.children) : [t]));
  const stats = q('stat');
  const all = [...photo, ...burst, ...text, ...stats];

  const ctx = gsap.context(() => {
    const trigger = { trigger: root, start: start ?? fxScroll.revealStart, once: true };
    if (reduced) {
      gsap.fromTo([...photo, ...text, ...stats], { opacity: 0 }, { opacity: 1, duration: fx.reducedFade, ease: ease.aura, scrollTrigger: trigger });
      return;
    }
    gsap.set(photo, { y: 140, opacity: 0, filter: `blur(${fx.ignite.blurPx}px) brightness(${fx.ignite.brightness})` });
    gsap.set(burst, { scale: 0.3, opacity: 0 });
    gsap.set(text, { x: 48, opacity: 0 });
    gsap.set(stats, { y: 24, opacity: 0 });
    const tl = gsap.timeline({ scrollTrigger: trigger });
    tl.add(() => playSound('boom'), 0.05)
      .to(burst, { scale: fx.surge.ringScale / 2, opacity: 0.9, duration: dur.ui, ease: ease.surge }, 0)
      .to(burst, { opacity: 0.35, duration: dur.reveal, ease: ease.aura }, dur.ui)
      .to(photo, { y: 0, opacity: 1, filter: 'blur(0px) brightness(1)', duration: dur.cinematic, ease: ease.surge }, 0.05)
      .to(photo, { filter: `blur(0px) brightness(${fx.ignite.peak})`, duration: dur.ui, ease: ease.aura, yoyo: true, repeat: 1 }, '>')
      .to(text, { x: 0, opacity: 1, duration: dur.reveal, ease: ease.aura, stagger: stagger.cards }, dur.micro)
      .to(stats, { y: 0, opacity: 1, duration: dur.reveal, ease: ease.aura, stagger: stagger.cards }, dur.ui);
  }, root);

  return {
    kill: () => {
      ctx.revert();
      gsap.set(all, { clearProps: 'all' });
    },
  };
}
