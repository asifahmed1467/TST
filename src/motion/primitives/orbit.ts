import gsap from 'gsap';
import { dur, ease, easeLoop, fx } from '../tokens';
import { gateLoop } from './idle';
import { isDom, isReduced, toElements, type MotionHandle, type MotionTarget, type PrimitiveOptions } from './target';

export interface OrbitOptions extends PrimitiveOptions {
  /** Seconds per revolution (20-40; default fx.orbit.mid). */
  period?: number;
  axis?: 'x' | 'y' | 'z';
  /** 1 = clockwise (default), -1 = counter. */
  direction?: 1 | -1;
}

export interface OrbitHandle extends MotionHandle {
  /**
   * Speed multiplier (1 = base period). Eases there in `dur.ui` (never a hard jump) so a hover
   * "spin up" feels heavy. No-op in reduced motion (nothing rotates).
   */
  setSpeed: (multiplier: number, duration?: number) => void;
  getSpeed: () => number;
}

/**
 * Orbit: rings/cameras circling forever, slow, different speed per ring (pass
 * fx.orbit.slow / mid / fast). Linear is allowed here: infinite rotation (§17.5).
 * DOM: rotation (deg). Drive: rotation.<axis> (radians).
 * Reduced: no auto-rotation.
 */
export function orbit(target: MotionTarget | null | undefined, o: OrbitOptions = {}): OrbitHandle {
  const noop: OrbitHandle = { kill: () => undefined, setSpeed: () => undefined, getSpeed: () => 1 };
  if (!target || isReduced(o)) return noop;
  const period = o.period ?? fx.orbit.mid;
  const dir = o.direction ?? 1;
  const axis = o.axis ?? (isDom(target) ? 'z' : 'y');
  const tweens: gsap.core.Tween[] = [];
  const undo: Array<() => void> = [];

  if (isDom(target)) {
    const prop = axis === 'z' ? 'rotation' : axis === 'x' ? 'rotationX' : 'rotationY';
    for (const el of toElements(target)) {
      const t = gsap.to(el, { [prop]: `+=${360 * dir}`, duration: period, ease: easeLoop, repeat: -1 });
      tweens.push(t);
      undo.push(gateLoop(el, [t]));
    }
  } else if (target.rotation) {
    const start = target.rotation[axis];
    tweens.push(gsap.to(target.rotation, { [axis]: start + Math.PI * 2 * dir, duration: period, ease: easeLoop, repeat: -1 }));
  }
  if (!tweens.length) return noop;
  return {
    kill: () => {
      undo.forEach((u) => u());
      tweens.forEach((t) => {
        gsap.killTweensOf(t);
        t.kill();
      });
    },
    setSpeed: (m, d = dur.ui) => tweens.forEach((t) => void gsap.to(t, { timeScale: m, duration: d, ease: ease.aura, overwrite: 'auto' })),
    getSpeed: () => tweens[0]?.timeScale() ?? 1,
  };
}
