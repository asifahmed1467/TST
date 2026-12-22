// One-time GSAP plugin registration. Import { gsap, ScrollTrigger } from here.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { fxMobile } from './tokens';
import { isMobileTier } from './device';

let registered = false;
export function registerGsap() {
  if (registered || typeof window === 'undefined') return;
  gsap.registerPlugin(ScrollTrigger);
  // Mobile URL-bar show/hide fires resize: never re-measure for it. Resize is debounced by GSAP itself.
  ScrollTrigger.config({ ignoreMobileResize: true });
  registered = true;
}
registerGsap();

/** Scrub smoothing for the current tier (mobile catches up faster = less per-frame work). */
/**
 * PERF: on desktop Lenis already lerps the scroll position, so a second smoothing layer (scrub: 0.8) only adds a
 * per-trigger tween that keeps the ticker busy after scroll stops. Desktop scrubs 1:1 (`true`).
 */
export const scrubAmount = (): number | true => (isMobileTier() ? fxMobile.scrub : true);
/** Numeric catch-up for quickTo-style smoothing helpers (Lenis already smooths, keep it short). */
export const scrubSeconds = (): number => (isMobileTier() ? fxMobile.scrub : 0.25);

let refreshTimer = 0;
/**
 * Batched ScrollTrigger.refresh(): many hooks tear down / build in the same tick (route change,
 * reduced-motion toggle); only ONE re-measure runs, after layout settles.
 */
export function refreshSoon(): void {
  if (typeof window === 'undefined') return;
  window.clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(() => {
    refreshTimer = 0;
    ScrollTrigger.refresh();
  }, fxMobile.refreshDebounce);
}

export { gsap, ScrollTrigger };
