// Dev FPS meter. Enabled by adding `?fps=1` to the URL. Mount `useFpsMeter('name')` inside a <Canvas>.
// - logs avg / min FPS per scene to the console every 5 s of ACTIVE rendering and on unmount
// - mirrors the numbers to `window.__AURA_FPS__[name]` so a test harness / QA can read them
// Frames are only counted while the canvas actually renders (frameloop 'demand' pauses -> no frames -> no skew).
// Gaps > 0.5 s (tab hidden, off-screen) are discarded rather than counted as slow frames.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Capacitor } from '@capacitor/core';

export interface FpsStat { avg: number; min: number; frames: number; seconds: number }

declare global {
  interface Window { __AURA_FPS__?: Record<string, FpsStat> }
}

export function fpsEnabled(): boolean {
  if (typeof location === 'undefined' || Capacitor.isNativePlatform()) return false; // never in the Android app
  try { return new URLSearchParams(location.search).get('fps') === '1'; } catch { return false; }
}

export function useFpsMeter(name: string, windowSec = 5): void {
  const on = useMemo(fpsEnabled, []);
  const s = useRef({ last: 0, frames: 0, time: 0, worst: 0 });

  const flush = (final: boolean) => {
    const st = s.current;
    if (st.time <= 0 || st.frames < 2) return;
    const stat: FpsStat = { avg: st.frames / st.time, min: st.worst > 0 ? 1 / st.worst : 0, frames: st.frames, seconds: st.time };
    (window.__AURA_FPS__ ??= {})[name] = stat;
    console.log(`[fps] ${name}${final ? ' (final)' : ''}: avg ${stat.avg.toFixed(1)}  min ${stat.min.toFixed(1)}  (${stat.frames} frames / ${stat.seconds.toFixed(1)}s)`);
    st.frames = 0; st.time = 0; st.worst = 0;
  };

  useFrame(() => {
    if (!on) return;
    const now = performance.now() / 1000;
    const st = s.current;
    const dt = now - st.last;
    st.last = now;
    if (dt <= 0 || dt > 0.5) return;
    st.frames++;
    st.time += dt;
    if (dt > st.worst) st.worst = dt;
    if (st.time >= windowSec) flush(false);
  });

  useEffect(() => () => { if (on) flush(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
