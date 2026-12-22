import gsap from 'gsap';
import { dur, ease, fx } from '../tokens';
import { gateLoop } from './idle';
import { isDom, isReduced, toElements, type MotionHandle, type MotionTarget, type PrimitiveOptions } from './target';

export interface DriftOptions extends PrimitiveOptions {
  /** Rise distance: px for DOM, world units for Drive (default fx.drift.rise / 1 px; Drive default 1.5). */
  rise?: number;
  sway?: number;
  /** Seconds for one rise cycle (default dur.drift). */
  duration?: number;
  /** Peak opacity for DOM embers/blobs (default 1). */
  opacity?: number;
}

/**
 * Drift: ambient embers/blobs slowly rising with sine sway. Never stops.
 * DOM: y rise + x sway + opacity envelope (random phase per element).
 * Drive: position.y / position.x loop.
 * Reduced: static, no loop.
 */
export function drift(target: MotionTarget | null | undefined, o: DriftOptions = {}): MotionHandle {
  if (!target) return { kill: () => undefined };
  const reduced = isReduced(o);
  const d = o.duration ?? dur.drift;
  const tweens: gsap.core.Animation[] = [];
  const undo: Array<() => void> = [];

  if (isDom(target)) {
    const els = toElements(target);
    if (reduced) {
      gsap.set(els, { opacity: (o.opacity ?? 1) * 0.6 });
      return { kill: () => undefined };
    }
    const rise = o.rise ?? fx.drift.rise;
    const sway = o.sway ?? fx.drift.sway;
    const peak = o.opacity ?? 1;
    els.forEach((el) => {
      const phase = Math.random() * d;
      const rt = gsap.timeline({ repeat: -1 });
      rt.fromTo(el, { y: 0 }, { y: -rise, duration: d, ease: ease.glide });
      rt.fromTo(el, { opacity: 0 }, { opacity: peak, duration: d * 0.3, ease: ease.aura, yoyo: true, repeat: 1 }, 0);
      rt.time(phase);
      const sw = gsap.fromTo(el, { x: -sway }, { x: sway, duration: d / 3, ease: ease.breathe, yoyo: true, repeat: -1, delay: -Math.random() * d });
      tweens.push(rt, sw);
      undo.push(gateLoop(el, [rt, sw]));
    });
  } else if (target.position && !reduced) {
    const rise = o.rise ?? 1.5;
    const sway = o.sway ?? 0.15;
    const p = target.position;
    const y0 = p.y;
    const x0 = p.x;
    tweens.push(
      gsap.to(p, { y: y0 + rise, duration: d / 2, ease: ease.breathe, yoyo: true, repeat: -1 }),
      gsap.fromTo(p, { x: x0 - sway }, { x: x0 + sway, duration: d / 3, ease: ease.breathe, yoyo: true, repeat: -1 }),
    );
  }
  return {
    kill: () => {
      undo.forEach((u) => u());
      tweens.forEach((t) => t.kill());
    },
  };
}

/**
 * Pure helper for per-frame particle code (CPU or shader mirror): drift offset at time t.
 * y rises monotonically (wrapped by `height`), x sways on a sine.
 */
export function driftAt(t: number, seed: number, height = 1, sway = 0.1, period = dur.drift) {
  const p = ((t / period + seed) % 1 + 1) % 1;
  return { x: Math.sin((t / (period / 3)) * Math.PI * 2 + seed * 6.2831) * sway, y: p * height, life: Math.sin(p * Math.PI) };
}
