import gsap from 'gsap';
import { dur, ease, fx } from '../tokens';
import { isDom, isReduced, toElements, type MotionHandle, type MotionTarget, type PrimitiveOptions } from './target';

export interface ChargeOptions extends PrimitiveOptions {
  /** DOM: glow layers that scale to 1.15 while charged (opacity stays with Breathe). */
  glow?: Element | Element[] | null;
  /** Tremble (1-2px noise jitter). Default true; ignored in reduced mode. */
  jitter?: boolean;
  /** Drive: charged uIntensity target (default 2). */
  intensity?: number;
  /** Drive: particle speed multiplier when charged (default 2.5). */
  speed?: number;
}

export interface ChargeHandle extends MotionHandle {
  /** Build energy (hover / focus / scroll). Idempotent. */
  start: () => void;
  /** Release back to idle. */
  stop: () => void;
  /** Drive charge to an arbitrary 0..1 (e.g. scroll-linked). Drive targets: scrubs uCharge directly. */
  setProgress: (p: number) => void;
}

/**
 * Charge: on hover energy builds: glow -> charged in dur.ui, particles x2.5, 1-2px tremble.
 * DOM: brightness filter + jitter on the target; glow layers grow (scale only). The target's
 * own scale/opacity are left to Breathe so both compose without fighting. Drive: uCharge 0->1, uIntensity->2, speed->2.5.
 * Reduced: brightness/opacity change only, no scale, no tremble.
 */
export function charge(target: MotionTarget | null | undefined, o: ChargeOptions = {}): ChargeHandle {
  const reduced = isReduced(o);
  const live: gsap.core.Tween[] = [];
  let jitterTween: gsap.core.Tween | null = null;
  const glowEls = toElements((o.glow ?? null) as Element | Element[] | null);
  const noop: ChargeHandle = { kill: () => undefined, start: () => undefined, stop: () => undefined, setProgress: () => undefined };
  if (!target) return noop;

  const run = (tw: gsap.core.Tween) => {
    live.push(tw);
    return tw;
  };
  const clear = () => {
    live.splice(0).forEach((t) => t.kill());
  };
  const killJitter = (els: Element[]) => {
    jitterTween?.kill();
    jitterTween = null;
    if (els.length) gsap.to(els, { x: 0, y: 0, duration: dur.tick, ease: ease.aura, overwrite: 'auto' });
  };

  if (isDom(target)) {
    const els = toElements(target);
    const d = reduced ? fx.reducedFade : dur.ui;
    return {
      start() {
        clear();
        run(gsap.to(els, { filter: `brightness(${fx.charge.glow})`, duration: d, ease: ease.aura, overwrite: 'auto' }));
        if (glowEls.length) run(gsap.to(glowEls, { scale: reduced ? 1 : 1.15, duration: d, ease: ease.aura, overwrite: 'auto' }));
        if (!reduced && o.jitter !== false) {
          const j = fx.charge.jitterPx;
          jitterTween = gsap.to(els, {
            x: `random(${-j}, ${j})`,
            y: `random(${-j}, ${j})`,
            duration: dur.tick,
            ease: ease.breathe,
            repeat: -1,
            repeatRefresh: true,
          });
        }
      },
      stop() {
        clear();
        killJitter(els);
        run(gsap.to(els, { filter: 'brightness(1)', duration: d, ease: ease.aura, overwrite: 'auto' }));
        if (glowEls.length) run(gsap.to(glowEls, { scale: 1, duration: d, ease: ease.aura, overwrite: 'auto' }));
      },
      setProgress(p) {
        gsap.set(els, { filter: `brightness(${1 + (fx.charge.glow - 1) * p})` });
      },
      kill() {
        clear();
        killJitter(els);
      },
    };
  }

  const drive = target;
  const tIntensity = o.intensity ?? fx.charge.intensity;
  const tSpeed = o.speed ?? fx.charge.particleSpeed;
  const base = { i: drive.uIntensity?.value ?? 1, s: drive.speed?.value ?? 1 };
  const to = (p: number, d: number) => {
    clear();
    if (drive.uCharge) run(gsap.to(drive.uCharge, { value: p, duration: d, ease: ease.aura, overwrite: 'auto' }));
    if (drive.uIntensity) run(gsap.to(drive.uIntensity, { value: base.i + (tIntensity - base.i) * p, duration: d, ease: ease.aura, overwrite: 'auto' }));
    if (drive.speed && !reduced) run(gsap.to(drive.speed, { value: base.s + (tSpeed - base.s) * p, duration: d, ease: ease.aura, overwrite: 'auto' }));
  };
  return {
    start: () => to(1, dur.ui),
    stop: () => to(0, dur.ui),
    setProgress(p) {
      const c = Math.min(1, Math.max(0, p));
      if (drive.uCharge) drive.uCharge.value = c;
      if (drive.uIntensity) drive.uIntensity.value = base.i + (tIntensity - base.i) * c;
      if (drive.speed && !reduced) drive.speed.value = base.s + (tSpeed - base.s) * c;
    },
    kill: clear,
  };
}
