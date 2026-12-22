// Magnetic pull for ANY element (cards, nav links, icons). Desktop / fine pointer only.
// `useMagnetic(ref)` is the drop-in for the UI engineer; MagneticButton keeps its own richer version.
import { useEffect, type RefObject } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { gsap } from '../gsapSetup';
import { isFinePointer } from '../device';
import { dur, ease, fx } from '../tokens';

export function magnetic(el: HTMLElement, strength: number = fx.magnetic.strength): () => void {
  if (!isFinePointer()) return () => undefined;
  const qx = gsap.quickTo(el, 'x', { duration: dur.ui, ease: ease.aura });
  const qy = gsap.quickTo(el, 'y', { duration: dur.ui, ease: ease.aura });
  let rect: DOMRect | null = null;
  const enter = () => {
    rect = el.getBoundingClientRect();
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const r = rect ?? (rect = el.getBoundingClientRect());
    qx((e.clientX - (r.left + r.width / 2)) * strength);
    qy((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const leave = () => {
    rect = null;
    qx(0);
    qy(0);
  };
  el.addEventListener('pointerenter', enter);
  el.addEventListener('pointermove', move, { passive: true });
  el.addEventListener('pointerleave', leave);
  return () => {
    el.removeEventListener('pointerenter', enter);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerleave', leave);
    gsap.killTweensOf(el, 'x,y');
    gsap.set(el, { x: 0, y: 0 });
  };
}

export function useMagnetic(ref: RefObject<HTMLElement | null>, strength: number = fx.magnetic.strength) {
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    return magnetic(el, strength);
  }, [ref, reduced, strength]);
}
