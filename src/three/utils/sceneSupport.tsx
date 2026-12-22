// Shared helpers for self-contained scene canvases: WebGL probe, error boundary, visibility tracking.
import { Component, useEffect, useState } from 'react';
import type { ErrorInfo, ReactNode, RefObject } from 'react';

/** Stateless WebGL probe (avoids mounting a Canvas that will throw). */
export function webglAvailable(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export class SceneBoundary extends Component<{ fallback: ReactNode; onError?: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(_e: Error, _i: ErrorInfo) { this.props.onError?.(); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

// ---- only ONE canvas renders at a time on phones: the scene with the largest visible area wins ----
interface Entry { area: number; set: (v: boolean) => void; win: boolean }
const entries = new Map<symbol, Entry>();
const isPhone = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(max-width: 767px)').matches;

// Share of the viewport covered by the most visible scene canvas (0..1). The fixed ScrollWorld background
// reads this to throttle itself while a foreground scene (hero, squad ring...) is the active canvas.
let foreground = 0;
const fgListeners = new Set<(v: number) => void>();
export const getForegroundShare = (): number => foreground;
export function subscribeForeground(fn: (v: number) => void): () => void {
  fgListeners.add(fn);
  return () => { fgListeners.delete(fn); };
}

function arbitrate() {
  let best: symbol | null = null;
  let bestArea = 0;
  entries.forEach((e, k) => { if (e.area > bestArea) { bestArea = e.area; best = k; } });
  const vp = typeof window !== 'undefined' ? Math.max(1, window.innerWidth * window.innerHeight) : 1;
  const share = Math.min(1, bestArea / vp);
  if (Math.abs(share - foreground) > 0.01) {
    foreground = share;
    fgListeners.forEach((f) => f(share));
  }
  entries.forEach((e, k) => {
    const win = !isPhone() || k === best;
    if (win !== e.win) { e.win = win; e.set(win); }
  });
}

/** True while the element intersects the viewport (with margin), the tab is visible and (on phones) it is the
 *  most visible scene. */
export function useSceneActive(wrap: RefObject<HTMLElement>, paused = false, mounted = true): boolean {
  const [inView, setInView] = useState(true);
  const [winner, setWinner] = useState(true);
  const [hidden, setHidden] = useState(typeof document !== 'undefined' && document.hidden);
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const id = Symbol('scene');
    const entry: Entry = { area: 0, set: setWinner, win: true };
    entries.set(id, entry);
    const io = new IntersectionObserver(
      ([e]) => {
        setInView((v) => (v === e.isIntersecting ? v : e.isIntersecting));
        entry.area = e.isIntersecting ? e.intersectionRect.width * e.intersectionRect.height : 0;
        arbitrate();
      },
      { rootMargin: '80px', threshold: [0, 0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1] },
    );
    io.observe(el);
    return () => { io.disconnect(); entries.delete(id); arbitrate(); };
  }, [wrap, mounted]);
  useEffect(() => {
    const on = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return inView && winner && !hidden && !paused;
}

/** True below the md breakpoint (767px). Reactive. */
export function useMobile(override?: boolean): boolean {
  const [m, setM] = useState(() => (typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false));
  useEffect(() => {
    if (override !== undefined) return;
    const mq = window.matchMedia('(max-width: 767px)');
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [override]);
  return override ?? m;
}
