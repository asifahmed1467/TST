// Card tilt (desktop, fine pointer): one delegated listener pair for the whole app. Cards under
// `main` (.glass, .result-card, [data-tilt]) lean toward the pointer in 3D; leaving settles them
// with the heavy Aura ease. Opt out with [data-no-tilt]. rotationX/Y only (transform).
import { gsap } from '../gsapSetup';
import { isFinePointer } from '../device';
import { dur, ease, fxCinema } from '../tokens';

const SEL = 'main .glass, main .result-card, main [data-tilt]';
const SKIP = '[data-no-tilt], .pcard, nav, header[role="banner"], form';

interface Tilt {
  rx: (v: number) => void;
  ry: (v: number) => void;
}

export function installCardTilt(): () => void {
  if (typeof window === 'undefined' || !isFinePointer()) return () => undefined;
  const cache = new WeakMap<HTMLElement, Tilt>();
  let cur: HTMLElement | null = null;
  let rect: DOMRect | null = null;
  let stale = false;
  let raf = 0;
  let px = 0;
  let py = 0;

  const get = (el: HTMLElement): Tilt => {
    let t = cache.get(el);
    if (!t) {
      gsap.set(el, { transformPerspective: fxCinema.tilt.perspective });
      t = {
        rx: gsap.quickTo(el, 'rotationX', { duration: dur.ui, ease: ease.aura }),
        ry: gsap.quickTo(el, 'rotationY', { duration: dur.ui, ease: ease.aura }),
      };
      cache.set(el, t);
    }
    return t;
  };
  const settle = (el: HTMLElement) => {
    const t = cache.get(el);
    if (!t) return;
    t.rx(0);
    t.ry(0);
  };

  const apply = () => {
    raf = 0;
    if (!cur) return;
    if (!rect || stale) {
      rect = cur.getBoundingClientRect();
      stale = false;
    }
    const nx = ((px - rect.left) / rect.width - 0.5) * 2;
    const ny = ((py - rect.top) / rect.height - 0.5) * 2;
    const t = get(cur);
    t.ry(Math.max(-1, Math.min(1, nx)) * fxCinema.tilt.deg);
    t.rx(-Math.max(-1, Math.min(1, ny)) * fxCinema.tilt.deg);
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const el = (e.target as Element | null)?.closest?.(SEL) as HTMLElement | null;
    if (el !== cur) {
      if (cur) settle(cur);
      cur = null;
      rect = null;
      if (el && !el.closest(SKIP)) {
        const r = el.getBoundingClientRect();
        if (r.width <= fxCinema.tilt.maxW && r.height <= fxCinema.tilt.maxH) {
          cur = el;
          rect = r;
        }
      }
    }
    if (!cur) return;
    px = e.clientX;
    py = e.clientY;
    if (!raf) raf = requestAnimationFrame(apply);
  };
  const onLeaveDoc = () => {
    if (cur) settle(cur);
    cur = null;
  };
  const onScroll = () => {
    stale = true;
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeaveDoc);
  return () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('scroll', onScroll);
    document.documentElement.removeEventListener('pointerleave', onLeaveDoc);
    if (raf) cancelAnimationFrame(raf);
    if (cur) settle(cur);
  };
}
