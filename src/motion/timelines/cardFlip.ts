// Card flip (§4.4) + "card scales to fill the screen, then the route changes" profile transition.
import { wipeNavigate } from '@/components/layout/PageTransition';
import { getReducedMotion } from '@/hooks/useReducedMotion';
import { playSound } from '@/lib/audio';
import { gsap } from '../gsapSetup';
import { palette } from '../palette';
import { dur, durFx, ease } from '../tokens';
import type { Killable, SquadRingHandle } from './types';

/** Flip a DOM card (2D grid / profile). Needs preserve-3d + backface-visibility in CSS (ui-owned). */
export function flipElement(el: Element, toBack: boolean, opts: { reduced?: boolean } = {}): Killable {
  playSound('whoosh');
  if (opts.reduced ?? getReducedMotion()) {
    // Reduced: cross-fade instead of rotating; the element's [data-face] children swap.
    const t = gsap.to(el, { opacity: 0, duration: dur.micro / 2, ease: ease.aura, yoyo: true, repeat: 1 });
    el.setAttribute('data-flipped', toBack ? '1' : '0');
    return { kill: () => void t.kill() };
  }
  const t = gsap.to(el, { rotationY: toBack ? 180 : 0, transformPerspective: 1200, duration: dur.reveal, ease: ease.glide });
  el.setAttribute('data-flipped', toBack ? '1' : '0');
  return { kill: () => void t.kill() };
}

/** Flip the 3D active card through the scene handle (whoosh included). */
export function flipActive(scene: SquadRingHandle | null, force?: boolean) {
  playSound('whoosh');
  scene?.flip(force);
}

export interface ProfileTransitionOptions {
  /** Where the card is on screen. Falls back to a centred 2:3 card. */
  rect?: DOMRect | null;
  /** Tier / aura color of the card being expanded. */
  color?: string;
  reduced?: boolean;
}

/**
 * Card scales up to fill the viewport (transform only), then the Aura Wipe navigates.
 * The fill layer lingers over the swap and fades once the new route is up.
 */
export function profileTransition(to: string, o: ProfileTransitionOptions = {}) {
  const reduced = o.reduced ?? getReducedMotion();
  if (reduced) return wipeNavigate(to);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const h = Math.min(vh * 0.62, 520);
  const r = o.rect ?? new DOMRect((vw - (h * 2) / 3) / 2, (vh - h) / 2, (h * 2) / 3, h);
  const color = o.color ?? palette.aura1;
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = `position:fixed;left:0;top:0;width:${r.width}px;height:${r.height}px;z-index:90;pointer-events:none;transform-origin:0 0;border-radius:18px;will-change:transform,opacity;background:linear-gradient(160deg,${color},${palette.aura2} 60%,${palette.void2});box-shadow:0 0 60px 8px ${color};`;
  document.body.appendChild(layer);
  playSound('whoosh');
  const sx = vw / r.width;
  const sy = vh / r.height;
  gsap.set(layer, { x: r.left, y: r.top, opacity: 0.9 });
  const tl = gsap.timeline({ onComplete: () => layer.remove() });
  tl.to(layer, { x: 0, y: 0, scaleX: sx, scaleY: sy, duration: dur.reveal, ease: ease.glide }, 0)
    .add(() => wipeNavigate(to), dur.reveal * 0.7)
    .to(layer, { opacity: 0, duration: dur.ui, ease: ease.aura }, dur.reveal * 0.7 + durFx.wipe + durFx.press);
  return { kill: () => (tl.kill(), layer.remove()) } satisfies Killable;
}
