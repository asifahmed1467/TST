// Typed seams between the timelines and the 3D scenes (scenes are owned by threejs-engineer).
// Everything here is a *structural* contract: the motion code never imports a scene component,
// only its handle type (type-only imports are erased, so no three chunk lands in the entry).
import type { HeroSceneHandle } from '@/three/scenes/HeroScene';
import type { SquadRingHandle as SquadSceneHandle } from '@/three/scenes/SquadRingScene';

export type HeroSceneLike = Pick<HeroSceneHandle, 'setScrollProgress'> & Partial<Pick<HeroSceneHandle, 'setCharge' | 'setIntensity'>>;

// ---------------------------------------------------------------------------
// Squad ring
// ---------------------------------------------------------------------------
/**
 * What the ring controller / entrance need. It is exactly a subset of the real
 * `SquadRingHandle` (src/three/scenes/SquadRingScene.tsx), so the scene ref can be passed
 * straight to `useSquadRingController(container, sceneRef, ...)` with no adapter:
 *
 *   const sceneRef = useRef<SquadRingHandle>(null)   // the scene's own type
 *   <SquadRingScene ref={sceneRef} drag={false} autoRotate={false} />
 *   const ring = useSquadRingController(containerRef, sceneRef, { count, onChange })
 *
 * Contract (verified against the scene source): rotation = cardIndexFloat * (2PI / count);
 * `setRotation` cancels any scene-side tween, so the controller owns the motion and *follows*
 * the scene when the scene moves itself (click on a side card, controlled activeIndex):
 * it polls `getRotation()` once per GSAP tick while it is not driving. No subscription needed.
 * `fxRing.direction` = +1 is correct for the real scene.
 */
export type SquadRingHandle = Pick<SquadSceneHandle, 'setRotation' | 'getRotation' | 'flip'> &
  Partial<Pick<SquadSceneHandle, 'getActiveIndex' | 'setCharge' | 'setIntensity' | 'getControls'>> & {
    /** Scene-side eased rotation (not used by the controller itself). */
    rotateTo?: (index: number, opts?: { duration?: number; immediate?: boolean }) => void;
    /** Optional: 0..1 entrance progress (cards fly in / fade). The real scene does not have it; the entrance falls back to `getControls().intensity`. */
    setIntro?: (p: number) => void;
    /** Optional: screen rect of a card, used as the origin of the profile transition. */
    getCardRect?: (index: number) => DOMRect | null;
    /** @deprecated No longer needed: the controller follows `getRotation()`. Kept so old adapters still type-check. */
    onActiveChange?: (cb: (index: number) => void) => () => void;
  };

export interface Killable {
  kill: () => void;
}

// ---------------------------------------------------------------------------
// Formation change (§5.3): shared by the DOM token board and the 3D PitchScene
// ---------------------------------------------------------------------------
/** Normalised pitch coordinates exactly as in `data/formations.ts`: x 0..1 left -> right, y 0..1 own goal -> opponent goal. */
export interface FormationPoint {
  x: number;
  y: number;
}

/**
 * Live, mutable per-token state. A scene keeps ONE array of these (length = number of tokens)
 * and reads it every frame; GSAP mutates it (no React state, no re-render per frame).
 *
 *  - x, y     normalised pitch position (written by the motion; the scene maps it to world space).
 *  - lift     0..1 hop while travelling (peaks mid-path, 0 at rest). Map to world Y (or ignore).
 *  - opacity  optional 0..1; only touched by the reduced-motion variant (fade -> snap -> fade).
 */
export interface PitchTokenState extends FormationPoint {
  lift: number;
  opacity?: number;
}

/**
 * The slice of the real `PitchSceneHandle` (src/three/scenes/PitchScene.tsx) the motion needs: live
 * `TokenState[]` (world x/z in `position`) and `slotToWorld` for the normalised <-> world mapping.
 * Structural, so the scene ref can be passed as is. `invalidate` is optional (demand frameloop).
 */
export interface PitchSceneMotionHandle {
  getTokens: () => Array<{ position: { x: number; y: number; z: number } }>;
  slotToWorld: (slot: { x: number; y: number }) => { x: number; y: number; z: number };
  invalidate?: () => void;
}

/**
 * Where a formation move writes to. `get`/`set` work in normalised pitch space; the sink maps
 * to pixels (DOM) or world units (3D). Build with `createDomTokenSink` / `createLiveTokenSink`
 * or implement your own.
 */
export interface FormationTokenSink {
  readonly count: number;
  get: (i: number) => FormationPoint;
  /** progress 0..1 along the path (for hop / glow), reduced variant passes opacity via `setOpacity`. */
  set: (i: number, x: number, y: number, progress: number) => void;
  setOpacity?: (i: number, opacity: number) => void;
  /** Called after each batch of writes in a frame (e.g. invalidate()). */
  flush?: () => void;
}

export interface FormationMoveOptions {
  /** Delay before the first token leaves (seconds). */
  delay?: number;
  onComplete?: () => void;
}

export interface FormationMotionHandle extends Killable {
  /** Animate every token to `targets[i]` along curved paths (0.9s, staggered). Cancels a running move (continues from the current positions). */
  moveTo: (targets: FormationPoint[], opts?: FormationMoveOptions) => void;
  /** Jump (no animation) - first paint / resize. */
  snapTo: (targets: FormationPoint[]) => void;
}

// ---------------------------------------------------------------------------
// Trophy cabinet (§5.4): one controller drives CSS cards AND 3D trophies
// ---------------------------------------------------------------------------
/**
 * Live per-trophy drive values that TrophyScene reads each frame (all dimensionless):
 *  - lift   0..1  raise above the shelf          - spin  radians, absolute yaw (scene adds its idle sway)
 *  - spot   0..1  spotlight / godray intensity   - charge 0..1 emissive + bloom push (uCharge)
 */
export interface TrophyDrive {
  lift: number;
  spin: number;
  spot: number;
  charge: number;
}

/** What TrophyScene should expose: `getTrophies()` returns a stable live array, one entry per trophy (same order as `trophies.ts`). */
export interface TrophySceneMotionHandle {
  getTrophies: () => TrophyDrive[];
  invalidate?: () => void;
}

// ---------------------------------------------------------------------------
// Portal (JoinCTA ring stack, or the 3D Portal object)
// ---------------------------------------------------------------------------
/** Optional 3D side of the portal: plain numbers / three.js props the scene reads each frame. */
export interface PortalDrive {
  uCharge?: { value: number };
  uIntensity?: { value: number };
  /** Spin / particle speed multiplier (1 idle -> fxPortal.hoverSpeed). */
  speed?: { value: number };
  shockwave?: { value: number };
}
