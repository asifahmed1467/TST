// Device / tier probes shared by the motion layer. Cheap, cached, SSR-safe.
import { fxMobile } from './tokens';

let coarse: MediaQueryList | null = null;
let narrow: MediaQueryList | null = null;
const mq = (q: string) => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(q) : null);

/** True for touch-first devices (no hover, coarse pointer): no custom cursor, tilt, magnet, trail. */
export function isTouch(): boolean {
  coarse ??= mq('(hover: none), (pointer: coarse)');
  return !!coarse?.matches;
}

/** True for fine pointers with hover (mouse / trackpad / pen). */
export function isFinePointer(): boolean {
  return !isTouch();
}

/** Mobile tier: touch OR a narrow viewport. Drives lower scrub, fewer timelines, no parallax. */
export function isMobileTier(): boolean {
  narrow ??= mq(`(max-width: ${fxMobile.maxWidth}px)`);
  return isTouch() || !!narrow?.matches;
}
