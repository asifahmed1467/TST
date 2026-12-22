// Fixed, pointer-less ambient layer: scroll-progress hairline + the section "aura flash"
// (a beam of light that sweeps across the viewport when a new section crosses the flash line).
// Transform / opacity only. Mounted by CustomCursor.tsx (App already mounts that), so no App edit.
import { useEffect, useRef } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { gsap, ScrollTrigger } from '../gsapSetup';
import { isMobileTier } from '../device';
import { palette } from '../palette';
import { scrollProgress } from '../scrollProgress';
import { dur, ease, fxCinema } from '../tokens';

type FlashFn = (viewportY: number, strength?: number) => void;
let flashImpl: FlashFn | null = null;

/** Sweep the aura beam across the viewport at `viewportY` (px from the top of the viewport). No-op when not mounted / reduced. */
export function flashAura(viewportY: number, strength = 1): void {
  flashImpl?.(viewportY, strength);
}

const fixedFull = { position: 'fixed', left: 0, top: 0, width: '100%', pointerEvents: 'none' } as const;

export function AuraAmbient() {
  const reduced = useReducedMotion();
  const barRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  // Whole-page progress for everyone (3D background, aura sky), also when motion is reduced.
  useEffect(() => {
    const st = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (self) => scrollProgress.set(self.progress), onRefresh: (self) => scrollProgress.set(self.progress) });
    scrollProgress.set(st.progress);
    return () => st.kill();
  }, []);

  useEffect(() => {
    if (reduced) return;
    const bar = barRef.current;
    const line = lineRef.current;
    const glow = glowRef.current;
    if (!bar || !line || !glow) return;
    const mobile = isMobileTier();

    gsap.set(bar, { scaleX: 0, transformOrigin: 'left center' });
    gsap.set([line, glow], { opacity: 0 });

    const setBar = gsap.quickSetter(bar, 'scaleX');
    const st = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => setBar(self.progress),
    });

    let tl: gsap.core.Timeline | null = null;
    flashImpl = (y, strength = 1) => {
      tl?.kill();
      gsap.set([line, glow], { y });
      gsap.set(line, { scaleX: 0, transformOrigin: 'center center' });
      tl = gsap.timeline();
      tl.to(line, { scaleX: 1, duration: dur.reveal, ease: ease.surge }, 0)
        .to(line, { opacity: fxCinema.flashPeak * strength, duration: dur.ui, ease: ease.aura }, 0)
        .to(line, { opacity: 0, duration: dur.reveal, ease: ease.aura }, dur.ui);
      if (!mobile) {
        tl.fromTo(glow, { scaleY: 0.3, opacity: 0 }, { scaleY: 1, opacity: 0.5 * strength, duration: dur.ui, ease: ease.surge }, 0).to(
          glow,
          { opacity: 0, duration: dur.reveal, ease: ease.aura },
          dur.ui,
        );
      }
    };

    return () => {
      flashImpl = null;
      tl?.kill();
      st.kill();
      gsap.killTweensOf([bar, line, glow]);
    };
  }, [reduced]);

  if (reduced) return null;
  return (
    <div aria-hidden="true" data-aura-ambient style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 60, contain: 'strict' }}>
      <div
        ref={barRef}
        style={{
          ...fixedFull,
          height: 2,
          background: `linear-gradient(90deg, ${palette.aura1}, ${palette.aura2})`,
          boxShadow: `0 0 12px ${palette.aura1}`,
          opacity: 0.85,
          transform: 'scaleX(0)',
        }}
      />
      <div
        ref={glowRef}
        style={{
          ...fixedFull,
          height: 240,
          marginTop: -120,
          background: `radial-gradient(ellipse at center, ${palette.aura2}55 0%, ${palette.aura1}22 40%, transparent 70%)`,
          opacity: 0,
        }}
      />
      <div
        ref={lineRef}
        style={{
          ...fixedFull,
          height: 1,
          background: `linear-gradient(90deg, transparent 0%, ${palette.aura1} 20%, ${palette.textHi} 50%, ${palette.aura2} 80%, transparent 100%)`,
          boxShadow: `0 0 18px 2px ${palette.aura2}`,
          opacity: 0,
        }}
      />
    </div>
  );
}

