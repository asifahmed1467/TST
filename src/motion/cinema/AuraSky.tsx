// Page-level aura sky: a fixed stack of pre-baked CSS radial-gradient layers (no blur filters, no canvas) so the dark
// void has violet / cyan / magenta / gold depth even where the WebGL scenes are small or paused. Cheap by construction:
//  - every layer is a static gradient promoted to its own compositor layer; only transform + opacity ever change
//  - scroll: ONE rAF loop reads the shared scroll store (Lenis -> ScrollTrigger -> scrollProgress), exponentially damps
//    it (frame-rate independent) and writes style.transform/opacity; it sleeps when settled (no work while idle)
//  - ambient: a slow WAAPI transform drift on an inner element runs on the compositor thread (zero JS per frame)
// Reduced motion: static violet + cyan wash, no scroll coupling, no drift.
import { useEffect, useRef } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { scrollProgress } from '../scrollProgress';
import { fxDepth } from '../tokens';

/** Hue stops down the page; `at` is page progress where the layer is strongest. */
const LAYERS = [
  { key: 'violet', at: 0, css: 'radial-gradient(ellipse 120% 70% at 50% 0%, color-mix(in srgb, var(--aura-1) 46%, transparent), transparent 70%), radial-gradient(ellipse 90% 60% at 100% 100%, color-mix(in srgb, var(--aura-1) 26%, transparent), transparent 70%)', depth: 1 },
  { key: 'cyan', at: 0.34, css: 'radial-gradient(ellipse 100% 65% at 0% 35%, color-mix(in srgb, var(--aura-2) 36%, transparent), transparent 70%), radial-gradient(ellipse 90% 55% at 100% 85%, color-mix(in srgb, var(--aura-2) 22%, transparent), transparent 70%)', depth: 2 },
  { key: 'magenta', at: 0.67, css: 'radial-gradient(ellipse 110% 65% at 100% 30%, color-mix(in srgb, var(--aura-3) 38%, transparent), transparent 70%), radial-gradient(ellipse 90% 60% at 0% 90%, color-mix(in srgb, var(--aura-3) 24%, transparent), transparent 70%)', depth: 3 },
  { key: 'gold', at: 1, css: 'radial-gradient(ellipse 120% 70% at 50% 100%, color-mix(in srgb, var(--legend) 40%, transparent), transparent 70%), radial-gradient(ellipse 80% 50% at 15% 20%, color-mix(in srgb, var(--legend) 16%, transparent), transparent 70%)', depth: 2 },
] as const;

const DAMP = 5; // 1/s, frame-rate independent

export function AuraSky() {
  const reduced = useReducedMotion();
  const outer = useRef<(HTMLDivElement | null)[]>([]);
  const inner = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const os = outer.current.filter((e): e is HTMLDivElement => !!e);
    const is = inner.current.filter((e): e is HTMLDivElement => !!e);
    if (os.length !== LAYERS.length || is.length !== LAYERS.length) return;
    const { peak, base, span, driftVh } = fxDepth.sky;
    if (reduced) {
      os.forEach((e, i) => { e.style.opacity = String(i === 0 ? base * 1.4 : i === 1 ? base : 0); });
      return;
    }
    let vh = window.innerHeight;
    const onResize = () => { vh = window.innerHeight; };
    window.addEventListener('resize', onResize, { passive: true });

    let cur = scrollProgress.get();
    let target = cur;
    let raf = 0;
    let last = 0;
    const write = (p: number) => {
      for (let i = 0; i < LAYERS.length; i++) {
        const l = LAYERS[i];
        const w = Math.max(0, 1 - Math.abs(p - l.at) / span);
        const el = os[i];
        el.style.opacity = (base * 0.35 + w * (peak - base * 0.35)).toFixed(3);
        el.style.transform = `translate3d(0,${(p * driftVh * 0.01 * vh * l.depth).toFixed(2)}px,0)`;
      }
    };
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      cur += (target - cur) * (1 - Math.exp(-DAMP * dt));
      if (Math.abs(target - cur) < 2e-5) { cur = target; raf = 0; last = 0; write(cur); return; }
      write(cur);
      raf = requestAnimationFrame(tick);
    };
    write(cur);
    const off = scrollProgress.subscribe((v) => {
      target = v;
      if (!raf) raf = requestAnimationFrame(tick);
    });

    // ambient drift on the compositor thread (inner elements, slow, offset per layer)
    const anims = is.map((el, i) =>
      el.animate(
        [
          { transform: 'translate3d(0,0,0) scale(1)' },
          { transform: `translate3d(${i % 2 ? -1.6 : 1.6}%,${i % 2 ? 1.2 : -1.2}%,0) scale(1.04)` },
          { transform: 'translate3d(0,0,0) scale(1)' },
        ],
        { duration: 38000 + i * 9000, iterations: Infinity, easing: 'ease-in-out' },
      ),
    );
    return () => {
      off();
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      anims.forEach((a) => a.cancel());
      os.forEach((e) => { e.style.opacity = ''; e.style.transform = ''; });
    };
  }, [reduced]);

  return (
    <div aria-hidden="true" data-aura-sky style={{ position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none', overflow: 'hidden', contain: 'strict' }}>
      {LAYERS.map((l, i) => (
        <div
          key={l.key}
          ref={(el) => { outer.current[i] = el; }}
          style={{ position: 'absolute', inset: '-6% -6%', opacity: i === 0 ? 0.6 : 0, willChange: 'transform, opacity', contain: 'strict' }}
        >
          <div
            ref={(el) => { inner.current[i] = el; }}
            style={{ position: 'absolute', inset: 0, backgroundImage: l.css, willChange: reduced ? undefined : 'transform' }}
          />
        </div>
      ))}
    </div>
  );
}

export default AuraSky;
