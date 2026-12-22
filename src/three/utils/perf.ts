// Shared performance policy for every 3D scene: DPR caps, mobile scaling and a runtime FPS governor.
//  - desktop DPR <= 1.5, mobile <= 1.25 (see dprCap)
//  - AdaptiveQuality (mount inside a <Canvas>) lowers the pixel ratio when frames run long and, if that is not
//    enough, asks the global tier to step down (only when the user left graphics on 'auto').
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useAppStore } from '@/store/useAppStore';
import type { QualityTier } from '@/store/useAppStore';
import { downgrade } from '@/hooks/useQualityTier';

export function isMobileDevice(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(max-width: 767px)').matches || window.matchMedia('(pointer: coarse)').matches;
}

const CAP: Record<QualityTier, [number, number]> = {
  // [desktop, mobile]
  high: [1.25, 1.25],
  medium: [1.25, 1],
  low: [1, 1],
};
/** Canvas DPR ceiling for a tier. Desktop <= 1.5, mobile <= 1.25. */
export function dprCap(tier: QualityTier, mobile: boolean): number {
  return CAP[tier][mobile ? 1 : 0];
}

/** Scales a particle / instance budget for phones. */
export const mobileScale = (n: number, mobile: boolean, k = 0.55): number => (mobile ? Math.round(n * k) : n);

const FLOOR_DPR = 0.75;
const WINDOW_S = 1.2;
const SLOW_MS = 24; // < ~42 fps
let lastTierDrop = 0;

/** FPS governor. Renders nothing; use as a component inside <Canvas>. */
export function AdaptiveQuality({ floor = FLOOR_DPR, slowMs = SLOW_MS }: { floor?: number; slowMs?: number }) {
  const setDpr = useThree((s) => s.setDpr);
  const acc = useRef({ time: 0, frames: 0, slow: 0, warm: 0 });
  const dprRef = useRef(0);
  useEffect(() => { dprRef.current = 0; }, [setDpr]);
  useFrame((state, dt) => {
    if (dt <= 0 || dt > 0.25) return; // tab hidden / paused gaps are not slow frames
    const a = acc.current;
    if (a.warm < 40) { a.warm++; return; } // first frames compile shaders
    a.time += dt;
    a.frames++;
    if (a.time < WINDOW_S) return;
    const ms = (a.time / a.frames) * 1000;
    a.time = 0; a.frames = 0;
    if (ms <= slowMs) { a.slow = 0; return; }
    const cur = state.viewport.dpr;
    if (cur > floor + 0.01) {
      setDpr(Math.max(floor, cur - 0.2));
      a.slow = 0;
      return;
    }
    if (++a.slow >= 2) {
      a.slow = 0;
      const now = performance.now();
      const st = useAppStore.getState();
      if (st.graphics === 'auto' && now - lastTierDrop > 8000) {
        lastTierDrop = now;
        st.setQuality(downgrade(st.quality));
      }
    }
  });
  return null;
}
