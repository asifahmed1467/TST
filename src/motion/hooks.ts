// React hooks over the aura primitives. Targets may be a ref to a DOM element, a ref
// to an array of elements, or a plain Drive (shader uniforms / three.js props).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { playSound } from '@/lib/audio';
import { breathe, type BreatheOptions } from './primitives/breathe';
import { charge, type ChargeHandle, type ChargeOptions } from './primitives/charge';
import { drift, type DriftOptions } from './primitives/drift';
import { ignite, type IgniteOptions } from './primitives/ignite';
import { orbit, type OrbitHandle, type OrbitOptions } from './primitives/orbit';
import { shimmer, type ShimmerOptions } from './primitives/shimmer';
import { surge, type SurgeOptions } from './primitives/surge';
import type { MotionTarget } from './primitives/target';

export type HookTarget = RefObject<Element | Element[] | null> | MotionTarget | null | undefined;

function resolve(t: HookTarget): MotionTarget | null {
  if (!t) return null;
  if (typeof t === 'object' && 'current' in t) return (t.current as MotionTarget | null) ?? null;
  return t as MotionTarget;
}

function useLatest<T>(v: T) {
  const r = useRef(v);
  r.current = v;
  return r;
}

/** Idle loop. Pass `glow` (ref'd element) to pulse its opacity 0.8 -> 1 alongside. */
export function useBreathe(target: HookTarget, opts: BreatheOptions & { enabled?: boolean } = {}) {
  const reduced = useReducedMotion();
  const o = useLatest(opts);
  const enabled = opts.enabled !== false;
  useEffect(() => {
    const t = resolve(target);
    if (!t || !enabled) return;
    const h = breathe(t, { ...o.current, reduced });
    return h.kill;
  }, [target, enabled, reduced, o]);
}

/**
 * Hover energy. Returns stable { start, stop, setProgress }. Pass `active` to control it
 * declaratively, or call the handle yourself (e.g. hovering a 3D sphere / scroll scrub).
 */
export function useCharge(target: HookTarget, opts: ChargeOptions & { active?: boolean } = {}): ChargeHandle {
  const reduced = useReducedMotion();
  const o = useLatest(opts);
  const handle = useRef<ChargeHandle | null>(null);
  const active = opts.active;
  useEffect(() => {
    const t = resolve(target);
    if (!t) return;
    handle.current = charge(t, { ...o.current, reduced });
    if (active) handle.current.start();
    return () => {
      handle.current?.kill();
      handle.current = null;
    };
  }, [target, reduced, o, active]);
  return useMemo<ChargeHandle>(
    () => ({
      start: () => handle.current?.start(),
      stop: () => handle.current?.stop(),
      setProgress: (p) => handle.current?.setProgress(p),
      kill: () => handle.current?.kill(),
    }),
    [],
  );
}

/** Returns `trigger(overrides?)`. Fire it on click / shockwave. */
export function useSurge(target: HookTarget, opts: SurgeOptions = {}) {
  const reduced = useReducedMotion();
  const o = useLatest(opts);
  return useCallback(
    (override: SurgeOptions = {}) => {
      const t = resolve(target);
      if (!t) return;
      return surge(t, { ...o.current, ...override, reduced });
    },
    [target, reduced, o],
  );
}

/** Enter-from-darkness, once. `when` gates it (e.g. inView). */
export function useIgnite(target: HookTarget, opts: IgniteOptions & { when?: boolean } = {}) {
  const reduced = useReducedMotion();
  const o = useLatest(opts);
  const when = opts.when !== false;
  const done = useRef(false);
  useLayoutEffect(() => {
    const t = resolve(target);
    if (!t || !when || done.current) return;
    done.current = true;
    ignite(t, { ...o.current, reduced });
  }, [target, when, reduced, o]);
}

export function useShimmer(target: HookTarget, opts: ShimmerOptions & { enabled?: boolean } = {}) {
  const reduced = useReducedMotion();
  const o = useLatest(opts);
  const enabled = opts.enabled !== false;
  useEffect(() => {
    const t = resolve(target);
    if (!t || !enabled) return;
    const h = shimmer(t, { ...o.current, reduced });
    return h.kill;
  }, [target, enabled, reduced, o]);
}

export function useDrift(target: HookTarget, opts: DriftOptions & { enabled?: boolean } = {}) {
  const reduced = useReducedMotion();
  const o = useLatest(opts);
  const enabled = opts.enabled !== false;
  useEffect(() => {
    const t = resolve(target);
    if (!t || !enabled) return;
    const h = drift(t, { ...o.current, reduced });
    return h.kill;
  }, [target, enabled, reduced, o]);
}

/**
 * Infinite slow rotation. Returns a stable `{ setSpeed(multiplier, duration?), getSpeed() }`
 * (hover spin-up: `setSpeed(fxPortal.hoverSpeed)` / `setSpeed(1)`); no-ops while not mounted or reduced.
 */
export function useOrbit(target: HookTarget, opts: OrbitOptions & { enabled?: boolean } = {}): Pick<OrbitHandle, 'setSpeed' | 'getSpeed'> {
  const reduced = useReducedMotion();
  const o = useLatest(opts);
  const enabled = opts.enabled !== false;
  const handle = useRef<OrbitHandle | null>(null);
  useEffect(() => {
    const t = resolve(target);
    if (!t || !enabled) return;
    const h = orbit(t, { ...o.current, reduced });
    handle.current = h;
    return () => {
      h.kill();
      handle.current = null;
    };
  }, [target, enabled, reduced, o]);
  return useMemo(
    () => ({
      setSpeed: (m: number, d?: number) => handle.current?.setSpeed(m, d),
      getSpeed: () => handle.current?.getSpeed() ?? 1,
    }),
    [],
  );
}

export interface AuraInteractionOptions {
  /** Glow layer(s) inside the element (opacity pulses / grows). */
  glow?: RefObject<Element | null>;
  /** Hover tick sound. Default true (still OFF unless audio is enabled). */
  sound?: boolean;
  /** Fire a surge ring on press. Default true. */
  surgeOnPress?: boolean;
  /** Skip idle breathing. */
  idle?: boolean;
  /** Element receiving breathe/charge transforms (defaults to host). */
  inner?: RefObject<Element | null>;
}

/**
 * The §17.8 contract in one call: idle Breathe, hover/focus Charge, press Surge.
 * Drop on any interactive element: `useAuraInteraction(ref)`.
 * The host should be position:relative (surge ring is appended inside it).
 */
export function useAuraInteraction(host: RefObject<HTMLElement | null>, opts: AuraInteractionOptions = {}) {
  const reduced = useReducedMotion();
  const o = useLatest(opts);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const inner = o.current.inner?.current ?? el;
    const glow = o.current.glow?.current ?? null;
    const idle = o.current.idle === false ? null : breathe(inner, { glow, reduced });
    const c = charge(inner, { glow, reduced });
    const enter = () => {
      c.start();
      if (o.current.sound !== false) playSound('tick');
    };
    const leave = () => c.stop();
    const down = (e: PointerEvent) => {
      if (o.current.surgeOnPress === false) return;
      const r = el.getBoundingClientRect();
      surge(el, { origin: { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }, reduced });
    };
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('focus', enter);
    el.addEventListener('blur', leave);
    el.addEventListener('pointerdown', down);
    return () => {
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('focus', enter);
      el.removeEventListener('blur', leave);
      el.removeEventListener('pointerdown', down);
      idle?.kill();
      c.kill();
    };
  }, [host, reduced, o]);
}
