import gsap from 'gsap';
import { palette } from '../palette';
import { durFx, ease, fx } from '../tokens';
import { watchVisible } from './idle';
import { isDom, isReduced, toElements, type MotionHandle, type MotionTarget, type PrimitiveOptions } from './target';

export interface ShimmerOptions extends PrimitiveOptions {
  /** DOM: follow the pointer while hovering the host (default true). */
  follow?: boolean;
  /** Band tint (default white, low alpha - always carries a hint of aura via blend). */
  tint?: string;
  /** Initial delay before first sweep (seconds). */
  delay?: number;
  /**
   * 'band' (default): diagonal holographic sweep across cards/text.
   * 'line': a short aura-tinted glint that travels along a thin line (2-3px rules, underlines,
   * tile top-lines). Horizontal, no skew, full height of the host.
   */
  variant?: 'band' | 'line';
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * Shimmer: holographic diagonal light sweep, 1.2s, every 4-6s at random; follows the
 * pointer while hovered.
 * DOM: injects an overlay band (transform only) into each host; host gets overflow:hidden
 *      if it is `visible` and position:relative if static.
 * Drive: drives `shimmer.value` 0->1 on the same random cadence.
 * Reduced: nothing moves.
 */
export function shimmer(target: MotionTarget | null | undefined, o: ShimmerOptions = {}): MotionHandle {
  if (!target || isReduced(o)) return { kill: () => undefined };
  let alive = true;
  const calls: gsap.core.Tween[] = [];
  const undo: Array<() => void> = [];

  const schedule = (fn: () => void, first = false) => {
    const d = first ? (o.delay ?? 0) + rand(0.5, fx.shimmer.gapMax) : rand(fx.shimmer.gapMin, fx.shimmer.gapMax);
    const c = gsap.delayedCall(d, () => {
      if (!alive) return;
      fn();
      schedule(fn);
    });
    calls.push(c);
  };

  if (isDom(target)) {
    for (const host of toElements(target) as HTMLElement[]) {
      const cs = getComputedStyle(host);
      const prevPos = host.style.position;
      const prevOverflow = host.style.overflow;
      if (cs.position === 'static') host.style.position = 'relative';
      if (cs.overflow === 'visible') host.style.overflow = 'hidden';

      const band = document.createElement('span');
      band.setAttribute('aria-hidden', 'true');
      const tint = o.tint ?? 'rgba(255,255,255,0.22)';
      const line = o.variant === 'line';
      const bw = line ? fx.shimmer.lineWidthPct : fx.shimmer.bandWidthPct;
      const travel = (100 / bw) * 100 + 40; // xPercent that carries the band fully past the host
      band.style.cssText = line
        ? `position:absolute;top:0;bottom:0;left:0;width:${bw}%;pointer-events:none;opacity:0;background:linear-gradient(90deg,transparent 0%,${palette.aura2} 35%,#fff 50%,${palette.aura2} 65%,transparent 100%);`
        : `position:absolute;top:-10%;bottom:-10%;left:0;width:${bw}%;pointer-events:none;opacity:0;background:linear-gradient(100deg,transparent 0%,${tint} 50%,transparent 100%);`;
      host.appendChild(band);
      gsap.set(band, { xPercent: -140, skewX: line ? 0 : fx.shimmer.skewDeg });

      let hovering = false;
      const vis = watchVisible(host);
      const sweep = () => {
        if (hovering || !vis.get()) return; // off-screen / hidden tab: skip the sweep entirely
        gsap
          .timeline()
          .set(band, { xPercent: -140, opacity: 1 })
          .to(band, { xPercent: travel, duration: durFx.shimmer, ease: ease.glide })
          .set(band, { opacity: 0 });
      };
      schedule(sweep, true);

      const move = (e: PointerEvent) => {
        const r = host.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        gsap.to(band, { opacity: 1, xPercent: ((px * 100 - bw / 2) / bw) * 100, duration: durFx.follow, ease: ease.aura, overwrite: 'auto' });
      };
      const enter = () => {
        hovering = true;
      };
      const leave = () => {
        hovering = false;
        gsap.to(band, { opacity: 0, duration: durFx.follow, ease: ease.aura, overwrite: 'auto' });
      };
      if (o.follow !== false) {
        host.addEventListener('pointerenter', enter);
        host.addEventListener('pointermove', move);
        host.addEventListener('pointerleave', leave);
      }
      undo.push(() => {
        vis.stop();
        host.removeEventListener('pointerenter', enter);
        host.removeEventListener('pointermove', move);
        host.removeEventListener('pointerleave', leave);
        gsap.killTweensOf(band);
        band.remove();
        host.style.position = prevPos;
        host.style.overflow = prevOverflow;
      });
    }
  } else if (target.shimmer) {
    const s = target.shimmer;
    schedule(() => {
      s.value = 0;
      gsap.to(s, { value: 1, duration: durFx.shimmer, ease: ease.glide });
    }, true);
    undo.push(() => gsap.killTweensOf(s));
  }

  return {
    kill() {
      alive = false;
      calls.forEach((c) => c.kill());
      undo.forEach((u) => u());
    },
  };
}
