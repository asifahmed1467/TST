import gsap from 'gsap';
import { playSound, type SoundName } from '@/lib/audio';
import { palette } from '../palette';
import { dur, durFx, ease, fx } from '../tokens';
import { isDom, isReduced, toElements, type MotionHandle, type MotionTarget, type PrimitiveOptions } from './target';

export interface SurgeOptions extends PrimitiveOptions {
  /** DOM: ring origin in the container, 0..1 (default centre). */
  origin?: { x: number; y: number };
  /** Ring colour (default Frost white-ish tinted with aura2). */
  color?: string;
  /** Ring diameter in px for DOM (default: container's larger side / 2, min 48). */
  size?: number;
  /** Skip the 60ms white flash. */
  noFlash?: boolean;
  onComplete?: () => void;
  /**
   * Sound in sync with the release (still gated by the audio toggle, OFF by default).
   * Default: 'boom' for Drive targets (shader / three.js shockwaves), none for DOM so that
   * ordinary buttons don't boom. Pass `false` to silence.
   */
  sound?: SoundName | false;
}

/**
 * Surge: release of energy. Shockwave ring (scale 0->4, opacity 1->0, dur.reveal, ease.surge)
 * + 60ms flash at 0.15 opacity.
 * DOM: spawns a ring + flash inside the container(s) (they are removed when done). The
 *      container should be position:relative/absolute; overflow may stay visible.
 * Drive: shockwave 0->1, uCharge/uIntensity spike then settle.
 * Reduced: a single soft opacity flash, no ring.
 */
export function surge(target: MotionTarget | null | undefined, o: SurgeOptions = {}): MotionHandle {
  const reduced = isReduced(o);
  const tl = gsap.timeline({ onComplete: o.onComplete });
  const cleanup: Array<() => void> = [];
  if (!target) return { kill: () => tl.kill() };
  const snd = o.sound ?? (isDom(target) ? false : 'boom');
  if (snd) playSound(snd);

  if (isDom(target)) {
    for (const host of toElements(target)) {
      const rect = host.getBoundingClientRect();
      const size = o.size ?? Math.max(48, Math.max(rect.width, rect.height) / 2);
      const ox = (o.origin?.x ?? 0.5) * 100;
      const oy = (o.origin?.y ?? 0.5) * 100;
      const color = o.color ?? palette.aura2;

      const flash = document.createElement('span');
      flash.setAttribute('aria-hidden', 'true');
      flash.style.cssText = `position:absolute;inset:0;pointer-events:none;border-radius:inherit;background:radial-gradient(circle at ${ox}% ${oy}%, #fff, ${color} 55%, transparent 80%);opacity:0;`;
      host.appendChild(flash);
      cleanup.push(() => flash.remove());

      if (reduced) {
        tl.fromTo(flash, { opacity: 0 }, { opacity: fx.surge.flashOpacity, duration: fx.reducedFade / 2, ease: ease.aura }, 0).to(
          flash,
          { opacity: 0, duration: fx.reducedFade, ease: ease.aura },
          '>',
        );
        continue;
      }

      const ring = document.createElement('span');
      ring.setAttribute('aria-hidden', 'true');
      ring.style.cssText = `position:absolute;left:${ox}%;top:${oy}%;width:${size}px;height:${size}px;margin:${-size / 2}px 0 0 ${-size / 2}px;border-radius:50%;pointer-events:none;border:1px solid ${color};box-shadow:0 0 24px -2px ${color}, inset 0 0 24px -4px ${color};opacity:0;will-change:transform,opacity;`;
      host.appendChild(ring);
      cleanup.push(() => ring.remove());

      tl.fromTo(
        ring,
        { scale: fx.surge.ringFrom, opacity: 1 },
        { scale: fx.surge.ringScale, opacity: 0, duration: dur.reveal, ease: ease.surge },
        0,
      );
      if (!o.noFlash) {
        tl.fromTo(flash, { opacity: 0 }, { opacity: fx.surge.flashOpacity, duration: durFx.flash / 2, ease: ease.aura }, 0).to(
          flash,
          { opacity: 0, duration: durFx.flash, ease: ease.aura },
          '>',
        );
      }
    }
    tl.eventCallback('onComplete', () => {
      cleanup.forEach((c) => c());
      o.onComplete?.();
    });
    return {
      kill: () => {
        tl.kill();
        cleanup.forEach((c) => c());
      },
    };
  }

  // Drive
  const d = target;
  if (d.shockwave) {
    tl.fromTo(d.shockwave, { value: 0 }, { value: 1, duration: reduced ? fx.reducedFade : dur.reveal, ease: ease.surge }, 0);
  }
  if (d.uCharge) {
    const c0 = d.uCharge.value;
    tl.to(d.uCharge, { value: 1, duration: durFx.press, ease: ease.surge }, 0).to(d.uCharge, { value: c0, duration: dur.reveal, ease: ease.aura }, '>');
  }
  if (d.uIntensity) {
    const i0 = d.uIntensity.value;
    tl.to(d.uIntensity, { value: reduced ? i0 : fx.surge.intensityPeak, duration: durFx.press, ease: ease.surge }, 0).to(
      d.uIntensity,
      { value: i0, duration: dur.reveal, ease: ease.aura },
      '>',
    );
  }
  if (d.scale && !reduced) {
    const s0 = d.scale.x;
    tl.to(d.scale, { x: s0 * 1.08, y: s0 * 1.08, z: s0 * 1.08, duration: durFx.press, ease: ease.surge }, 0).to(
      d.scale,
      { x: s0, y: s0, z: s0, duration: dur.reveal, ease: ease.aura },
      '>',
    );
  }
  return { kill: () => tl.kill() };
}
