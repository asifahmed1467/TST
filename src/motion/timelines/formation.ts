// Formation change (§5.3): tokens travel to their new slots along curved paths, 0.9s (dur.reveal),
// staggered. One implementation for the DOM token board AND the 3D PitchScene: the path maths runs
// in normalised pitch space (data/formations.ts coordinates) and a "sink" maps it to pixels or
// world units. Quadratic Bezier interpolation, no MotionPath plugin.
// Reduced motion: tokens fade out, snap, fade in (opacity only, no travel).
import { gsap } from '../gsapSetup';
import { dur, ease, fx, fxFormation, stagger } from '../tokens';
import type { FormationMotionHandle, FormationMoveOptions, FormationPoint, FormationTokenSink, PitchSceneMotionHandle, PitchTokenState } from './types';

const clamp01 = (v: number) => Math.min(1.05, Math.max(-0.05, v));

/** Point on a quadratic Bezier (p0 -> p1 with control c) at t. */
export function quadPoint(p0: FormationPoint, c: FormationPoint, p1: FormationPoint, t: number): FormationPoint {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x,
    y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y,
  };
}

/** Control point bowing sideways of the straight path; alternate sides per token so paths fan instead of colliding. */
export function curveControl(p0: FormationPoint, p1: FormationPoint, index: number): FormationPoint {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy) || 1;
  const side = index % 2 === 0 ? 1 : -1;
  const bow = fxFormation.curve * len * side;
  return {
    x: clamp01((p0.x + p1.x) / 2 + (-dy / len) * bow),
    y: clamp01((p0.y + p1.y) / 2 + (dx / len) * bow),
  };
}

export function formationMotion(sink: FormationTokenSink, o: { reduced?: boolean } = {}): FormationMotionHandle {
  let tl: gsap.core.Timeline | null = null;
  const stop = () => {
    tl?.kill();
    tl = null;
  };

  const writeAll = (targets: FormationPoint[]) => {
    const n = Math.min(sink.count, targets.length);
    for (let i = 0; i < n; i++) sink.set(i, targets[i].x, targets[i].y, 1);
    sink.flush?.();
  };
  const snapTo = (targets: FormationPoint[]) => {
    stop();
    writeAll(targets);
  };

  const moveTo = (targets: FormationPoint[], opts: FormationMoveOptions = {}) => {
    stop();
    const n = Math.min(sink.count, targets.length);
    if (n === 0) {
      opts.onComplete?.();
      return;
    }

    if (o.reduced) {
      const fade = { v: 1 };
      const write = () => {
        for (let i = 0; i < n; i++) sink.setOpacity?.(i, fade.v);
        sink.flush?.();
      };
      tl = gsap
        .timeline({ delay: opts.delay, onComplete: opts.onComplete })
        .to(fade, { v: fxFormation.fadeDip, duration: fx.reducedFade / 2, ease: ease.aura, onUpdate: write })
        .add(() => writeAll(targets))
        .to(fade, { v: 1, duration: fx.reducedFade / 2, ease: ease.aura, onUpdate: write });
      return;
    }

    tl = gsap.timeline({
      delay: opts.delay,
      onUpdate: () => sink.flush?.(),
      onComplete: () => {
        tl = null;
        sink.flush?.();
        opts.onComplete?.();
      },
    });
    for (let i = 0; i < n; i++) {
      const from = { ...sink.get(i) };
      const to = targets[i];
      if (Math.hypot(to.x - from.x, to.y - from.y) < 1e-4) continue;
      const c = curveControl(from, to, i);
      const prog = { t: 0 };
      tl.to(
        prog,
        {
          t: 1,
          duration: dur.reveal,
          ease: ease.glide,
          onUpdate: () => {
            const p = quadPoint(from, c, to, prog.t);
            sink.set(i, p.x, p.y, prog.t);
          },
        },
        i * stagger.words,
      );
    }
    if (tl.duration() === 0) {
      stop();
      opts.onComplete?.();
    }
  };

  return { moveTo, snapTo, kill: stop };
}

// ---------------------------------------------------------------------------
// Sinks
// ---------------------------------------------------------------------------
export interface DomTokenSink extends FormationTokenSink {
  /** Re-measure the container and re-apply positions (call on resize; done automatically with ResizeObserver). */
  refresh: () => void;
  destroy: () => void;
}

/**
 * DOM tokens: each token must be `position:absolute; left:0; top:0` inside `container`
 * (position:relative). Motion is transform only (x/y px + centred via xPercent/yPercent).
 * Own goal is at the BOTTOM by default (y: 0 -> 1 maps to bottom -> top); pass `flipY:false` for the opposite.
 */
export function createDomTokenSink(container: HTMLElement, tokens: HTMLElement[], opts: { flipY?: boolean } = {}): DomTokenSink {
  const flip = opts.flipY !== false;
  const pos: FormationPoint[] = tokens.map(() => ({ x: 0.5, y: 0.5 }));
  let w = container.clientWidth;
  let h = container.clientHeight;
  const place = (i: number) =>
    gsap.set(tokens[i], { x: pos[i].x * w, y: (flip ? 1 - pos[i].y : pos[i].y) * h, xPercent: -50, yPercent: -50 });
  const refresh = () => {
    w = container.clientWidth;
    h = container.clientHeight;
    tokens.forEach((_, i) => place(i));
  };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(refresh) : null;
  ro?.observe(container);
  return {
    count: tokens.length,
    get: (i) => pos[i],
    set: (i, x, y) => {
      pos[i] = { x, y };
      place(i);
    },
    setOpacity: (i, v) => void gsap.set(tokens[i], { opacity: v }),
    refresh,
    destroy: () => ro?.disconnect(),
  };
}

/**
 * 3D / live-state tokens: the scene owns a stable `PitchTokenState[]` and maps (x, y) to world
 * space each frame. `lift` hops 0 -> 1 -> 0 over the path (sin), `opacity` is only used in reduced mode.
 */
export function createLiveTokenSink(getTokens: () => PitchTokenState[], invalidate?: () => void): FormationTokenSink {
  return {
    get count() {
      return getTokens().length;
    },
    get: (i) => {
      const t = getTokens()[i];
      return { x: t.x, y: t.y };
    },
    set: (i, x, y, progress) => {
      const t = getTokens()[i];
      if (!t) return;
      t.x = x;
      t.y = y;
      t.lift = progress >= 1 ? 0 : Math.sin(Math.PI * progress);
    },
    setOpacity: (i, v) => {
      const t = getTokens()[i];
      if (t) t.opacity = v;
    },
    flush: invalidate,
  };
}

type WorldToken = ReturnType<PitchSceneMotionHandle['getTokens']>[number];

/**
 * The real PitchScene: tokens are `TokenState` with world x/z in `position`. The normalised <-> world
 * mapping is recovered from `slotToWorld` (affine: probe the pitch corners), so nothing here imports three.
 * `getTokens` is re-read on every access (the scene may rebuild the array when the roster changes).
 */
export function createPitchTokenSink(
  getTokens: () => WorldToken[],
  slotToWorld: PitchSceneMotionHandle['slotToWorld'],
  invalidate?: () => void,
): FormationTokenSink {
  const o = slotToWorld({ x: 0, y: 0 });
  const e = slotToWorld({ x: 1, y: 1 });
  const kx = e.x - o.x || 1;
  const kz = e.z - o.z || 1;
  return {
    get count() {
      return getTokens().length;
    },
    get: (i) => {
      const p = getTokens()[i].position;
      return { x: (p.x - o.x) / kx, y: (p.z - o.z) / kz };
    },
    set: (i, x, y) => {
      const p = getTokens()[i]?.position;
      if (!p) return;
      p.x = o.x + x * kx;
      p.z = o.z + y * kz;
    },
    flush: invalidate,
  };
}

/**
 * `customMove` for PitchScene (replaces its built-in tween): `<PitchScene customMove={move} />` where
 * `move = createPitchCustomMove(() => sceneRef.current, () => reduced)`. Resolves when the move ends.
 * Duration / stagger come from the motion tokens (0.9s, stagger.words), not from `opts`.
 */
export function createPitchCustomMove(getScene: () => PitchSceneMotionHandle | null, isReduced: () => boolean = () => false) {
  let active: FormationMotionHandle | null = null;
  return (tokens: WorldToken[], slots: FormationPoint[]): Promise<void> => {
    const scene = getScene();
    active?.kill();
    if (!scene) {
      // scene handle not ready: place tokens straight on their slots using a local identity-free fallback (do nothing)
      return Promise.resolve();
    }
    const sink = createPitchTokenSink(() => tokens, scene.slotToWorld.bind(scene), scene.invalidate?.bind(scene));
    const h = formationMotion(sink, { reduced: isReduced() });
    active = h;
    return new Promise<void>((resolve) => h.moveTo(slots, { onComplete: resolve }));
  };
}
