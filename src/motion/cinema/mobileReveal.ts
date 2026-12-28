// Phones: one calm reveal per section (fade + small rise, runs once, compositor-only).
// Replaces the scrubbed 3D entrances and pins that jittered when the address bar resized the viewport.
import type { Killable } from '../timelines/types';

const SKIP = '[data-aura-skip], [aria-labelledby="hero-title"]';

export function mobileReveal(main: Element): Killable {
  // Every infinite CSS animation in a block that is off screen is paused (and resumes when it comes back).
  const blocks = Array.from(main.querySelectorAll<HTMLElement>('main > section, main > div, [data-hero-pin]'));
  const pauser = new IntersectionObserver((entries) => {
    for (const e of entries) (e.target as HTMLElement).classList.toggle('m-off', !e.isIntersecting);
  }, { rootMargin: '120px 0px 120px 0px' });
  blocks.forEach((b) => pauser.observe(b));
  const sections = Array.from(main.querySelectorAll<HTMLElement>('section')).filter((s) => !s.matches(SKIP) && !s.closest(SKIP));
  const vh = window.innerHeight;
  const hidden: HTMLElement[] = [];
  sections.forEach((s) => {
    // Anything already on screen (or scrolled past) is never hidden: no flash on load / restore.
    if (s.getBoundingClientRect().top < vh * 0.92) return;
    s.classList.add('m-rev');
    hidden.push(s);
  });
  if (!hidden.length) return { kill: () => { pauser.disconnect(); blocks.forEach((b) => b.classList.remove('m-off')); } };

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting || e.boundingClientRect.top < 0) { (e.target as HTMLElement).classList.add('m-in'); io.unobserve(e.target); }
    }
  }, { threshold: 0.06, rootMargin: '0px 0px -6% 0px' });
  hidden.forEach((s) => io.observe(s));

  return {
    kill: () => {
      pauser.disconnect();
      blocks.forEach((b) => b.classList.remove('m-off'));
      io.disconnect();
      hidden.forEach((s) => s.classList.remove('m-rev', 'm-in'));
    },
  };
}
