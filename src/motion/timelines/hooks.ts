// React hooks over the Wave 2 timelines. Each owns its ScrollTrigger / gsap cleanup and
// re-creates on reduced-motion changes. Targets are refs; scenes are passed as refs too
// because they mount lazily.
import { useEffect, useLayoutEffect, useMemo, useRef, type FocusEventHandler, type PointerEventHandler, type RefObject } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { isMobileTier } from '../device';
import { statsCountUp } from './statsCountUp';
import { heroScrollOut } from './heroScrollOut';
import { heroCinematic } from './heroCinematic';
import { manifesto } from './manifesto';
import { spotlightReveal } from './spotlightReveal';
import { squadRingController, squadRingEntrance, type SquadRingController } from './squadRing';
import { flipElement, flipActive, profileTransition, type ProfileTransitionOptions } from './cardFlip';
import { createDomTokenSink, createPitchCustomMove, createPitchTokenSink, formationMotion, type DomTokenSink } from './formation';
import { portalMotion, type PortalRing } from './portal';
import { timelineDraw } from './timelineDraw';
import { trophyMotion, type TrophyMotionHandle } from './trophy';
import type {
  FormationMotionHandle,
  FormationTokenSink,
  HeroSceneLike,
  PitchSceneMotionHandle,
  PortalDrive,
  SquadRingHandle,
  TrophySceneMotionHandle,
} from './types';

type ElRef<T extends Element = HTMLElement> = RefObject<T | null>;
type SceneRef<T> = RefObject<T | null>;

/** Hero: dolly into the sphere on scroll. `overlay` = HTML overlay element(s) that fade/lift. */
export function useHeroScrollOut(section: ElRef, scene: SceneRef<HeroSceneLike>, overlay?: ElRef) {
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const s = section.current;
    if (!s) return;
    const h = heroScrollOut({ section: s, overlay: overlay?.current ?? null, getScene: () => scene.current, reduced });
    return h.kill;
  }, [section, scene, overlay, reduced]);
}

/**
 * Hero cinematic: sticky stage inside a tall runway, scrubbed in depth (see heroCinematic.ts).
 * Reduced motion: no pin, no scrub; opacity-only fade (heroScrollOut reduced branch).
 */
export function useHeroCinematic(runway: ElRef, stage: ElRef, scene: SceneRef<HeroSceneLike>, overlay?: ElRef) {
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const r = runway.current;
    const s = stage.current;
    if (!r || !s) return;
    if (isMobileTier()) return; // phones: static hero, no pinned scrub
    const h = reduced
      ? heroScrollOut({ section: s, overlay: overlay?.current ?? null, getScene: () => scene.current, reduced: true })
      : heroCinematic({ runway: r, stage: s, getScene: () => scene.current });
    return h.kill;
  }, [runway, stage, scene, overlay, reduced]);
}

/** Manifesto: pinned word-by-word light-up. `text` is the element whose text gets split. */
export function useManifesto(section: ElRef, text: ElRef) {
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const s = section.current;
    const t = text.current;
    if (!s || !t) return;
    return manifesto({ section: s, text: t, reduced }).kill;
  }, [section, text, reduced]);
}

/** Squad ring entrance (once, on first view). */
export function useSquadRingEntrance(section: ElRef, scene: SceneRef<SquadRingHandle>, overlay?: ElRef) {
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const s = section.current;
    if (!s) return;
    return squadRingEntrance({ section: s, getScene: () => scene.current, overlay: overlay?.current ?? null, reduced }).kill;
  }, [section, scene, overlay, reduced]);
}

export interface UseSquadRingControllerOptions {
  count: number;
  initialIndex?: number;
  autoRotate?: boolean;
  onChange?: (index: number) => void;
}

/**
 * Drag/swipe + inertia + snap, arrow keys, prev/next, auto-rotate after 4s idle.
 * `container` should be focusable (tabIndex=0) for keyboard control.
 * Returns stable { next, prev, goTo, flip, getIndex, setHold }.
 */
export function useSquadRingController(
  container: ElRef,
  scene: SceneRef<SquadRingHandle>,
  { count, initialIndex = 0, autoRotate = true, onChange }: UseSquadRingControllerOptions,
): Pick<SquadRingController, 'next' | 'prev' | 'goTo' | 'flip' | 'getIndex' | 'setHold'> {
  const reduced = useReducedMotion();
  const ctrl = useRef<SquadRingController | null>(null);
  const cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    const el = container.current;
    if (!el || count < 1) return;
    ctrl.current = squadRingController({
      container: el,
      getScene: () => scene.current,
      count,
      initialIndex,
      autoRotate,
      reduced,
      onChange: (i) => cb.current?.(i),
    });
    return () => {
      ctrl.current?.kill();
      ctrl.current = null;
    };
    // initialIndex intentionally read once per (re)creation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [container, scene, count, autoRotate, reduced]);
  return useMemo(
    () => ({
      next: () => ctrl.current?.next(),
      prev: () => ctrl.current?.prev(),
      goTo: (i: number) => ctrl.current?.goTo(i),
      flip: (force?: boolean) => ctrl.current?.flip(force),
      getIndex: () => ctrl.current?.getIndex() ?? 0,
      setHold: (h: boolean) => ctrl.current?.setHold(h),
    }),
    [],
  );
}

/** Stats count-up for every `[data-count]` under `root` (1.6s power3.out, once). */
export function useStatsCountUp(root: ElRef) {
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const r = root.current;
    if (!r) return;
    return statsCountUp(r, { reduced }).kill;
  }, [root, reduced]);
}

/** Single-number variant (e.g. inside Counter): reads data-count/data-pad/data-suffix off the element. */
export function useCountUp(el: ElRef<HTMLElement>) {
  useStatsCountUp(el);
}

/** Spotlight: photo rises with a light burst, text staggers. Uses data-spot="photo|burst|text|stat". */
export function useSpotlightReveal(root: ElRef) {
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const r = root.current;
    if (!r) return;
    return spotlightReveal({ root: r, reduced }).kill;
  }, [root, reduced]);
}

/** DOM card flip + profile transition helpers (stable callbacks). */
export function useCardFlip() {
  return useMemo(
    () => ({
      flipElement,
      flipActive,
      /** Card scales to fill the screen, then the Aura Wipe navigates to `/player/:slug`. */
      openProfile: (slug: string, o?: ProfileTransitionOptions) => profileTransition(`/player/${slug}`, o),
    }),
    [],
  );
}

// ---------------------------------------------------------------------------
// Wave 3/4: formation change, trophies, achievements timeline, portal
// ---------------------------------------------------------------------------

/**
 * Formation change on ANY token surface. `getSink` is resolved lazily on every call (scenes mount
 * late), so return null until ready. Returns a stable { moveTo(points, opts?), snapTo(points), kill }.
 * See `useDomFormationMotion` / `usePitchFormationMotion` for the two ready-made surfaces.
 */
export function useFormationMotion(getSink: () => FormationTokenSink | null): FormationMotionHandle {
  const reduced = useReducedMotion();
  const get = useRef(getSink);
  get.current = getSink;
  const red = useRef(reduced);
  red.current = reduced;
  const inst = useRef<{ sink: FormationTokenSink; reduced: boolean; h: FormationMotionHandle } | null>(null);
  useEffect(
    () => () => {
      inst.current?.h.kill();
      inst.current = null;
    },
    [],
  );
  return useMemo<FormationMotionHandle>(() => {
    const resolve = () => {
      const sink = get.current();
      if (!sink) return null;
      if (!inst.current || inst.current.sink !== sink || inst.current.reduced !== red.current) {
        inst.current?.h.kill();
        inst.current = { sink, reduced: red.current, h: formationMotion(sink, { reduced: red.current }) };
      }
      return inst.current.h;
    };
    return {
      moveTo: (t, o) => resolve()?.moveTo(t, o),
      snapTo: (t) => resolve()?.snapTo(t),
      kill: () => inst.current?.h.kill(),
    };
  }, []);
}

/**
 * DOM token board. `container` is position:relative; every token is position:absolute; left:0; top:0
 * (motion is transform-only, centred on the point). `count` = number of tokens (re-creates the sink when it
 * changes: call `snapTo` afterwards). Own goal at the bottom unless `flipY:false`.
 */
export function useDomFormationMotion(
  container: ElRef,
  tokens: RefObject<ReadonlyArray<HTMLElement | null>>,
  opts: { count: number; flipY?: boolean },
): FormationMotionHandle {
  const sink = useRef<DomTokenSink | null>(null);
  const { count, flipY } = opts;
  useLayoutEffect(() => {
    const c = container.current;
    const els = (tokens.current ?? []).filter(Boolean) as HTMLElement[];
    if (!c || !els.length) return;
    const s = createDomTokenSink(c, els, { flipY });
    sink.current = s;
    return () => {
      s.destroy();
      sink.current = null;
    };
  }, [container, tokens, count, flipY]);
  return useFormationMotion(() => sink.current);
}

/**
 * 3D pitch: pass the PitchScene ref (its real handle satisfies `PitchSceneMotionHandle`). Use with
 * `<PitchScene autoMove={false} />` and call `moveTo(formation.slots)` when the formation changes; or
 * keep autoMove and pass `usePitchCustomMove(ref)` as `customMove` instead (same motion, scene-driven).
 */
export function usePitchFormationMotion(scene: SceneRef<PitchSceneMotionHandle>): FormationMotionHandle {
  const cache = useRef<{ scene: PitchSceneMotionHandle; sink: FormationTokenSink } | null>(null);
  return useFormationMotion(() => {
    const s = scene.current;
    if (!s) return null;
    if (cache.current?.scene !== s) {
      cache.current = { scene: s, sink: createPitchTokenSink(() => s.getTokens(), s.slotToWorld.bind(s), s.invalidate?.bind(s)) };
    }
    return cache.current.sink;
  });
}

/** `customMove` for `<PitchScene customMove={...} />` (keeps the scene's formation-prop auto-move, replaces its tween with ours). Stable identity. */
export function usePitchCustomMove(scene: SceneRef<PitchSceneMotionHandle>) {
  const reduced = useReducedMotion();
  const red = useRef(reduced);
  red.current = reduced;
  return useMemo(() => createPitchCustomMove(() => scene.current, () => red.current), [scene]);
}

export interface TrophyCardProps {
  onPointerEnter: PointerEventHandler;
  onPointerLeave: PointerEventHandler;
  onPointerDown: PointerEventHandler;
  onFocus: FocusEventHandler;
  onBlur: FocusEventHandler;
}
export interface UseTrophyMotion extends Omit<TrophyMotionHandle, 'kill'> {
  /** Spread on card i: `<li {...tm.cardProps(i)}>` (hover, focus, press). */
  cardProps: (i: number) => TrophyCardProps;
}

/**
 * Trophy lift / rotate / spotlight for CSS cards AND the 3D TrophyScene at the same time (matched by index).
 * `cards`: ref to an array of card elements; `scene`: TrophyScene ref exposing `getTrophies()`. Both optional.
 * Selecting (`select(i)`) keeps trophy i raised and dims the others while the info panel is open.
 */
export function useTrophyMotion(opts: {
  cards?: RefObject<ReadonlyArray<HTMLElement | null>>;
  scene?: SceneRef<TrophySceneMotionHandle>;
}): UseTrophyMotion {
  const reduced = useReducedMotion();
  const ctrl = useRef<TrophyMotionHandle | null>(null);
  const keep = useRef<number | null>(null);
  const o = useRef(opts);
  o.current = opts;
  useEffect(() => {
    ctrl.current = trophyMotion({
      getCards: () => o.current.cards?.current ?? [],
      getScene: () => o.current.scene?.current ?? null,
      reduced,
    });
    if (keep.current !== null) ctrl.current.select(keep.current);
    return () => {
      ctrl.current?.kill();
      ctrl.current = null;
    };
  }, [reduced]);
  return useMemo<UseTrophyMotion>(
    () => ({
      hover: (i) => ctrl.current?.hover(i),
      leave: (i) => ctrl.current?.leave(i),
      press: (i) => ctrl.current?.press(i),
      select: (i) => {
        keep.current = i;
        ctrl.current?.select(i);
      },
      getSelected: () => keep.current,
      cardProps: (i) => ({
        onPointerEnter: (e) => {
          if (e.pointerType === 'mouse' || e.pointerType === 'pen') ctrl.current?.hover(i);
        },
        onPointerLeave: () => ctrl.current?.leave(i),
        onPointerDown: () => ctrl.current?.press(i),
        onFocus: () => ctrl.current?.hover(i),
        onBlur: () => ctrl.current?.leave(i),
      }),
    }),
    [],
  );
}

/**
 * Achievements timeline: the line draws with the scroll, nodes light up as they pass the viewport
 * centre. `nodes` is a ref to an array of node elements (see timelineDraw.ts for the markup contract).
 * Pass `count` (nodes.length) so it re-measures if the list changes.
 */
export function useTimelineDraw(
  line: ElRef,
  nodes: RefObject<ReadonlyArray<HTMLElement | null>>,
  opts: { count?: number; container?: ElRef } = {},
) {
  const reduced = useReducedMotion();
  const { count, container } = opts;
  useLayoutEffect(() => {
    const l = line.current;
    if (!l) return;
    return timelineDraw({ line: l, nodes: nodes.current ?? [], container: container?.current ?? null, reduced }).kill;
  }, [line, nodes, container, count, reduced]);
}

/**
 * Portal Charge + Surge (and idle): attaches its own listeners to `host`. Rings orbit (alternate
 * directions), spin up on hover, halo Breathes / Charges, press = Surge + boom. `getDrive` hooks a 3D
 * portal's uniforms (uCharge / uIntensity / speed / shockwave). Do NOT also put useOrbit / useBreathe /
 * useCharge on the same elements. Returns stable { hover(on), press() } for manual use.
 */
export function usePortalMotion(
  host: ElRef,
  opts: {
    rings?: Array<{ ref: ElRef<Element>; period?: number; direction?: 1 | -1 }>;
    halo?: ElRef<Element>;
    getDrive?: () => PortalDrive | null;
  } = {},
) {
  const reduced = useReducedMotion();
  const h = useRef<ReturnType<typeof portalMotion> | null>(null);
  const o = useRef(opts);
  o.current = opts;
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const rings: PortalRing[] = (o.current.rings ?? []).flatMap((r) => (r.ref.current ? [{ el: r.ref.current, period: r.period, direction: r.direction }] : []));
    h.current = portalMotion({
      host: el,
      rings,
      halo: o.current.halo?.current ?? null,
      getDrive: () => o.current.getDrive?.() ?? null,
      reduced,
    });
    return () => {
      h.current?.kill();
      h.current = null;
    };
  }, [host, reduced]);
  return useMemo(
    () => ({
      hover: (on: boolean) => h.current?.hover(on),
      press: (origin?: { x: number; y: number }) => h.current?.press(origin),
    }),
    [],
  );
}
