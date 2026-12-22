import gsap from 'gsap';
import { dur, ease, fx } from '../tokens';
import { isDom, isReduced, toElements, type MotionHandle, type MotionTarget, type PrimitiveOptions } from './target';

export interface IgniteOptions extends PrimitiveOptions {
  delay?: number;
  stagger?: number;
  y?: number;
  /** Final uIntensity for Drive targets (default 1). */
  intensity?: number;
  onComplete?: () => void;
}

/**
 * Ignite: element enters from darkness. y 40->0, blur 12px->0, brightness .3->1,
 * then a 1-cycle glow peak. Runs once; returns the timeline handle.
 * DOM: transform/opacity/filter only; filter is cleared afterwards.
 * Drive: uIntensity .3 -> peak -> target, position.y rise.
 * Reduced: opacity fade only.
 */
export function ignite(target: MotionTarget | null | undefined, o: IgniteOptions = {}): MotionHandle & { timeline: gsap.core.Timeline } {
  const reduced = isReduced(o);
  const tl = gsap.timeline({ delay: o.delay ?? 0, onComplete: o.onComplete });
  if (!target) return { kill: () => tl.kill(), timeline: tl };
  const y = o.y ?? fx.ignite.y;

  if (isDom(target)) {
    const els = toElements(target);
    if (reduced) {
      tl.fromTo(els, { opacity: 0 }, { opacity: 1, duration: dur.ui, ease: ease.aura, stagger: o.stagger ?? 0 });
    } else {
      tl.fromTo(
        els,
        { y, opacity: 0, filter: `blur(${fx.ignite.blurPx}px) brightness(${fx.ignite.brightness})` },
        { y: 0, opacity: 1, filter: 'blur(0px) brightness(1)', duration: dur.reveal, ease: ease.aura, stagger: o.stagger ?? 0 },
      )
        .to(els, { filter: `blur(0px) brightness(${fx.ignite.peak})`, duration: dur.ui / 2, ease: ease.aura, stagger: o.stagger ?? 0 }, `>-${dur.micro}`)
        .to(els, { filter: 'blur(0px) brightness(1)', duration: dur.ui, ease: ease.breathe, stagger: o.stagger ?? 0 }, '>')
        .set(els, { clearProps: 'filter' });
    }
    return { kill: () => tl.kill(), timeline: tl };
  }

  const end = o.intensity ?? 1;
  if (target.uIntensity) {
    target.uIntensity.value = fx.ignite.brightness;
    if (reduced) tl.to(target.uIntensity, { value: end, duration: fx.reducedFade, ease: ease.aura });
    else
      tl.to(target.uIntensity, { value: end * fx.ignite.peak, duration: dur.reveal, ease: ease.aura }).to(target.uIntensity, {
        value: end,
        duration: dur.ui,
        ease: ease.breathe,
      });
  }
  if (target.position && !reduced) {
    const y1 = target.position.y;
    target.position.y = y1 - y * 0.01;
    tl.to(target.position, { y: y1, duration: dur.reveal, ease: ease.aura }, 0);
  }
  return { kill: () => tl.kill(), timeline: tl };
}
