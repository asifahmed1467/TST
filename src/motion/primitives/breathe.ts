import gsap from 'gsap';
import { dur, ease, fx } from '../tokens';
import { gateLoop } from './idle';
import { isDom, isReduced, toElements, type MotionHandle, type MotionTarget, type PrimitiveOptions } from './target';

export interface BreatheOptions extends PrimitiveOptions {
  /** Scale peak (default fx.breathe.scale = 1.03). */
  scale?: number;
  /** Glow range (default 0.8 -> 1). */
  glowMin?: number;
  glowMax?: number;
  /** DOM only: extra glow layers whose opacity pulses glowMin -> glowMax. */
  glow?: Element | Element[] | null;
  /** Random phase offset per element (default true). Pass a number (seconds) to fix it. */
  phase?: boolean | number;
}

/**
 * Breathe: glow intensity + scale pulse like a living energy field. Infinite.
 * DOM: scale (+ opacity on `glow` layers). Drive: uIntensity glowMin->glowMax, scale.
 * Reduced: static at rest (no loop).
 */
export function breathe(target: MotionTarget | null | undefined, o: BreatheOptions = {}): MotionHandle {
  const scale = o.scale ?? fx.breathe.scale;
  const gMin = o.glowMin ?? fx.breathe.glowMin;
  const gMax = o.glowMax ?? fx.breathe.glowMax;
  const half = dur.breathe / 2;
  const reduced = isReduced(o);
  const tweens: gsap.core.Tween[] = [];
  const undo: Array<() => void> = [];
  const glowEls = toElements(o.glow as Element[] | Element | undefined);
  const delay = () => (typeof o.phase === 'number' ? o.phase : o.phase === false ? 0 : Math.random() * dur.breathe);

  if (!target) return { kill: () => undefined };

  if (isDom(target)) {
    if (reduced) {
      if (glowEls.length) gsap.set(glowEls, { opacity: gMax });
      return { kill: () => undefined };
    }
    for (const el of toElements(target)) {
      const d = delay();
      const t = gsap.fromTo(el, { scale: 1 }, { scale, duration: half, ease: ease.breathe, yoyo: true, repeat: -1, delay: d });
      tweens.push(t);
      undo.push(gateLoop(el, [t]));
    }
    for (const el of glowEls) {
      const t = gsap.fromTo(el, { opacity: gMin }, { opacity: gMax, duration: half, ease: ease.breathe, yoyo: true, repeat: -1, delay: delay() });
      tweens.push(t);
      undo.push(gateLoop(el, [t]));
    }
  } else {
    if (reduced) {
      if (target.uIntensity) target.uIntensity.value = gMax;
      return { kill: () => undefined };
    }
    const d = delay();
    if (target.uIntensity) {
      target.uIntensity.value = gMin;
      tweens.push(gsap.to(target.uIntensity, { value: gMax, duration: half, ease: ease.breathe, yoyo: true, repeat: -1, delay: d }));
    }
    if (target.scale) {
      tweens.push(
        gsap.to(target.scale, { x: scale, y: scale, z: scale, duration: half, ease: ease.breathe, yoyo: true, repeat: -1, delay: d }),
      );
    }
  }
  return {
    kill: () => {
      undo.forEach((u) => u());
      tweens.forEach((t) => t.kill());
    },
  };
}
