/**
 * SquadRingScene — 3D card carousel (§4.4). Lazy-load this module; it pulls in three.js.
 *
 * PUBLIC API (animation-engineer / SquadShowcase)
 * -----------------------------------------------
 *   const ref = useRef<SquadRingHandle>(null);
 *   <SquadRingScene ref={ref} players={players} activeIndex={i} onActiveChange={setI}
 *                   onCardClick={(idx, wasActive) => ...} onFlipChange={(flipped) => ...} />
 *
 *   Props
 *     players          Player[]  (never imported here). 0 players -> renders nothing; 1 -> single centred card.
 *     activeIndex      controlled index; a change that did not come from us rotates the ring (shortest way).
 *     onActiveChange   (index) fired as soon as the front-most card changes (drag, tween, GSAP, keyboard).
 *     onCardHover      (index | null)   onCardClick (index, wasActive)   onFlipChange (flipped, index)
 *     formation        preferred formation printed on the back (default club.defaultFormation)
 *     drag             built-in drag + inertia + snap (default true). Pass false if you drive setRotation yourself.
 *     autoRotate       smooth eternal drift: continuous motion with slow-in/slow-out emphasis on the front card (speed dips
 *                      to ~30% as a card passes the front, peaks between cards), glow + scale pop and a light sweep on
 *                      the new front card. Pauses on drag / hover / pointer-inside / keyboard focus / flip / off-screen /
 *                      hidden tab / reduced motion and resumes after 2.5s idle (eased in). Default OFF; when ON the
 *                      motion controller must not auto-rotate too (SquadShowcase: scene autoRotate + controller autoRotate:false).
 *     entrance         assemble animation: cards fly in from a scattered field and lock into the ring (default on; off under
 *                      reduced motion). Plays when the scene first becomes visible.
 *     Residency        with many players only the visible arc is mounted (~11-15 cards, others hold no textures/materials);
 *                      photo textures are refcounted and disposed shortly after a card leaves the arc.
 *     rings            'auto' | 1 | 2.  auto = >24 cards on desktop -> two counter-rotating rings. Mobile is ALWAYS one ring
 *                      (camera is pulled back instead) -- deliberate deviation from the >16 rule in §4.4, per Wave 2 brief.
 *     mobile           force the mobile composition (default: matchMedia max-width 767px).
 *     eventSource      element that receives pointer events when an HTML overlay covers the canvas.
 *     paused, className, onReady
 *
 *   SquadRingHandle (imperative)
 *     rotateTo(index, {duration?})   eased (power2.inOut, 0.9s) rotation, shortest direction around the ring.
 *     setRotation(rad) / getRotation()   absolute ring rotation in radians; card i is front-most at rad = i * 2PI/n.
 *                                    Cancels a running tween; wraps freely (rad can exceed 2PI) -- use for drag/inertia.
 *     getActiveIndex()
 *     flip(force?)                   flips the ACTIVE card (rotateY 180deg, 0.9s) -- stats / formation / signature skill.
 *     setCharge(v) / setIntensity(v) 0..1 external charge (max with hover charge) / base uIntensity (Ignite).
 *     getControls()                  LIVE mutable { rotation, charge, intensity, flip, dolly, uniforms, step, count }.
 *                                    gsap.to(ctl, { rotation, charge, flip, dolly }) works directly.
 *                                    dolly 0..1 pulls the camera in on the active card (shared-element transition).
 *
 *   Layout: radius = max(4, n*1.4*1.15/2PI); n <= 3 -> flat fanned arc (no wrap); two rings alternate cards
 *   (even -> upper ring, odd -> lower) and rotate in opposite directions; the camera follows the ring of the active card.
 *   Interaction: pointer tilt on the active card (max 12deg) + shine follows pointer; click active = flip, click other = rotateTo.
 *   Quality (QUALITY_PRESETS): dpr cap, bloom via AuraPostFX('squad'), card aura embers on/reduced/off.
 *   frameloop 'demand' when off-screen / tab hidden / reduced motion. Canvas is aria-hidden: the DOM overlay is the a11y source.
 *   No WebGL / context error -> <SquadRingFallback/> (exported, static CSS).
 */
import { forwardRef, memo, startTransition, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Group, MathUtils, Vector3 } from 'three';
import { club } from '@/config/club.config';
import { tierColor } from '@/motion/palette';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useEffectiveQuality } from '@/store/useAppStore';
import { QUALITY_PRESETS } from '@/hooks/useQualityTier';
import type { Player } from '@/types/player';
import { createAuraUniforms } from '../uniforms';
import type { AuraUniforms } from '../uniforms';
import { AuraPostFX } from '../effects/AuraPostFX';
import { useFpsMeter } from '../utils/fpsMeter';
import { AdaptiveQuality } from '../utils/perf';
import { flushUploads, setMaxAnisotropy } from '../utils/cardTextures';
import { CardEmbers, EMBER_COUNT } from '../objects/CardEmbers';
import { CARD_H, CARD_W, PlayerCard3D } from '../objects/PlayerCard3D';
import type { CardLayout } from '../objects/PlayerCard3D';
import { SquadRingFallback } from '../fallbacks';
import { SceneBoundary, useSceneActive, webglAvailable } from '../utils/sceneSupport';

// ---------------------------------------------------------------- layout (pure, exported for tests)
export { SquadRingFallback };

export type SquadLayoutMode = 'arc' | 'ring' | 'rings';
export interface SquadLayout {
  mode: SquadLayoutMode;
  /** per ring radius (index 1 only used for 'rings') */
  radius: [number, number];
  /** cards per ring */
  counts: [number, number];
  ringY: [number, number];
  /** extra depth of each ring (ring 1 is the back / upper layer) */
  ringZ: [number, number];
}
export const ARC_MAX = 3;
/** From this many players on, the squad is laid out as two stacked, counter-rotating layers (desktop AND phones). */
export const TWO_RING_MIN = 8;
/** arc length between neighbouring cards of one ring (world units); the two rings interleave so the shown density doubles */
export const RING_STEP = 2.3;
const BACK_PUSH = 1.5; // the back / upper layer sits on a wider, further-away ring

export const ringRadius = (count: number, step = RING_STEP) => Math.max(4, (count * step) / (2 * Math.PI));

export function computeSquadLayout(count: number, opts: { mobile?: boolean; rings?: 'auto' | 1 | 2 } = {}): SquadLayout {
  const { rings = 'auto' } = opts;
  if (count <= ARC_MAX) return { mode: 'arc', radius: [0, 0], counts: [count, 0], ringY: [0, 0], ringZ: [0, 0] };
  const two = rings === 2 || (rings === 'auto' && count >= TWO_RING_MIN);
  if (!two) return { mode: 'ring', radius: [ringRadius(count, CARD_W * 1.15), 0], counts: [count, 0], ringY: [0, 0], ringZ: [0, 0] };
  const a = Math.ceil(count / 2); // even indices: front / lower layer
  const b = count - a; // odd indices: back / upper layer
  const y = CARD_H * 0.55;
  return {
    mode: 'rings',
    radius: [ringRadius(a), ringRadius(b) + BACK_PUSH],
    counts: [a, b],
    ringY: [-y, y],
    ringZ: [0, -1.1],
  };
}

const ARC_SPACING = 1.8;
const mod = (v: number, n: number) => ((v % n) + n) % n;
const smooth = (a: number, b: number, x: number) => { const t = MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut3 = (t: number) => 1 - Math.pow(1 - t, 3);

// ---------------------------------------------------------------- public types
export interface SquadControls {
  /** radians; card i is front-most at i * 2PI / count */
  rotation: number;
  charge: number;
  intensity: number;
  /** 0..1 flip progress of the active card */
  flip: number;
  /** 0..1 camera push-in on the active card */
  dolly: number;
  readonly uniforms: AuraUniforms;
  readonly step: number;
  readonly count: number;
}
export interface SquadRingHandle {
  rotateTo: (index: number, opts?: { duration?: number }) => void;
  setRotation: (rad: number) => void;
  getRotation: () => number;
  getActiveIndex: () => number;
  flip: (force?: boolean) => void;
  setCharge: (v: number) => void;
  setIntensity: (v: number) => void;
  getControls: () => SquadControls;
}
export interface SquadRingSceneProps {
  players: Player[];
  activeIndex?: number;
  onActiveChange?: (index: number) => void;
  onCardHover?: (index: number | null) => void;
  onCardClick?: (index: number, wasActive: boolean) => void;
  onFlipChange?: (flipped: boolean, index: number) => void;
  onReady?: () => void;
  formation?: string;
  drag?: boolean;
  autoRotate?: boolean;
  entrance?: boolean;
  rings?: 'auto' | 1 | 2;
  mobile?: boolean;
  eventSource?: HTMLElement | RefObject<HTMLElement>;
  paused?: boolean;
  className?: string;
}

interface Ctl {
  p: number; // position in card units
  tween: { from: number; to: number; t: number; dur: number; ease: (t: number) => number } | null;
  flip: number;
  flipTween: { from: number; to: number; t: number } | null;
  charge: number;
  intensity: number;
  dolly: number;
  hover: boolean;
  dragging: boolean;
  active: number;
  emitted: number;
  idle: number;
  n: number;
  camZ: number;
  /** pointer is inside the carousel / focus is inside it: auto-rotate holds */
  inside: boolean;
  focused: boolean;
  /** drift cycle (see AUTO_*) */
  autoOn: boolean;
  autoBase: number;
  autoU: number;
  autoGain: number;
  /** transient bloom push (assemble finish, new front card) */
  pulse: number;
}

// ---- auto-rotate motion: constant drift + eased step => never stops, but lingers on every front card
const AUTO_T = 3.6; // seconds per card
const AUTO_DRIFT = 0.38; // share of the step that is plain drift
const AUTO_IDLE = 2; // seconds of no input before it resumes
const autoF = (u: number) => AUTO_DRIFT * u + (1 - AUTO_DRIFT) * (0.5 - 0.5 * Math.cos(Math.PI * u));
const autoInv = (y: number) => { let lo = 0, hi = 1; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (autoF(m) < y) lo = m; else hi = m; } return (lo + hi) / 2; };
const ENTER_DUR = 1.5; // per-card fly-in
const ENTER_SPREAD = 1.0; // stagger window
const hash1 = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

function useIsMobile(override?: boolean): boolean {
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

// ---------------------------------------------------------------- rig (inside Canvas)
interface RigProps {
  players: Player[];
  layoutInfo: SquadLayout;
  ctl: { current: Ctl };
  uniforms: AuraUniforms;
  chargeOut: { current: number };
  still: boolean;
  mobile: boolean;
  formation?: string;
  autoRotate: boolean;
  entrance: boolean;
  activeState: number;
  onActive: (i: number) => void;
  onHover?: (i: number | null) => void;
  onClickCard: (i: number) => void;
}

interface SlotProps {
  player: Player;
  index: number;
  layout: CardLayout;
  shared: AuraUniforms;
  formation?: string;
  still: boolean;
  prio: number;
  slots: { current: (Group | null)[] };
  ctl: { current: Ctl };
  onHover?: (i: number | null) => void;
  onClickCard: (i: number) => void;
}
/** One mounted card. Memoised with stable props so a change of the front card does not re-render the whole ring. */
const Slot = memo(function Slot({ player, index, layout, shared, formation, still, prio, slots, ctl, onHover, onClickCard }: SlotProps) {
  const invalidate = useThree((s) => s.invalidate);
  return (
    <group ref={(g) => { if (g) g.rotation.order = 'YXZ'; slots.current[index] = g; }} visible={false}>
      <PlayerCard3D
        player={player}
        layout={layout}
        shared={shared}
        formation={formation}
        still={still}
        prio={prio}
        onHoverChange={(h) => {
          document.body.style.cursor = h ? 'pointer' : '';
          if (index === ctl.current.active) ctl.current.hover = h;
          onHover?.(h ? index : null);
          invalidate();
        }}
        onSelect={(e) => { if (e.delta <= 6) onClickCard(index); }}
      />
    </group>
  );
});

const circ = (a: number, b: number, n: number) => { const d = mod(a - b, n); return d > n / 2 ? d - n : d; };
const TAU = Math.PI * 2;

function Rig({ players, layoutInfo, ctl, uniforms, chargeOut, still, mobile, formation, autoRotate, entrance, activeState, onActive, onHover, onClickCard }: RigProps) {
  useFpsMeter('squad');
  const { camera, invalidate, pointer, size, gl } = useThree();
  // before any card mounts: every sampled layer gets the hardware max anisotropy (crisp angled cards)
  useMemo(() => setMaxAnisotropy(gl.capabilities.getMaxAnisotropy()), [gl]);
  const tier = useEffectiveQuality();
  const preset = QUALITY_PRESETS[tier];
  const n = players.length;
  const slots = useRef<(Group | null)[]>([]);
  const layouts = useMemo<CardLayout[]>(() => players.map(() => ({ fade: 1, flip: 0 })), [players]);
  const activeAnchor = useRef<Group | null>(null);
  const embersFade = useRef(1);
  const clock = useRef(2);
  const hoverCharge = useRef(0);
  const look = useMemo(() => new Vector3(), []);
  const camY = useRef(0);
  const camX = useRef(0);
  const sdt = useRef(1 / 60); // smoothed frame time: drift integrates this so irregular rAF timestamps never show as stutter
  const asm = useRef(entrance && !still ? 0 : ENTER_DUR + ENTER_SPREAD + 1);
  const residentRef = useRef<number[]>([]);

  // ---- residency: only the visible arc (+ a preload margin) is mounted; textures / materials exist only for these ----
  const reach = layoutInfo.mode === 'rings' ? (mobile ? 5 : 7) : mobile ? 5 : tier === 'low' ? 5 : 6;
  const [center, setCenter] = useState(activeState);
  // hysteresis: the window only re-centres every 2 cards, so mounting happens rarely and always off-screen
  useEffect(() => { if (Math.abs(circ(activeState, center, n)) >= 2) setCenter(activeState); }, [activeState, center, n]);
  const resident = useMemo(() => {
    const out: number[] = [];
    if (layoutInfo.mode === 'arc' || n <= 2 * reach + 3) { for (let i = 0; i < n; i++) out.push(i); return out; }
    for (let o = 0; o <= reach + 1; o++) { out.push(mod(center + o, n)); if (o > 0) out.push(mod(center - o, n)); } // nearest first
    return out;
  }, [layoutInfo.mode, n, reach, center]);
  residentRef.current = resident;

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    sdt.current += (dt - sdt.current) * 0.2;
    const c = ctl.current;
    c.n = n;
    if (!still) clock.current += dt;
    uniforms.uTime.value = clock.current;
    let busy = false;
    // textures (photos, labels) are uploaded here, a little per frame, long before their card is on screen
    if (flushUploads(state.gl)) busy = true;

    // ---- assemble entrance clock ----
    const assembling = asm.current < ENTER_DUR + ENTER_SPREAD;
    if (assembling) {
      asm.current += dt;
      busy = true;
      c.idle = 0;
      if (asm.current >= ENTER_DUR + ENTER_SPREAD) c.pulse = 1; // light flash when the ring locks in
    }
    const asmT = asm.current;

    // ---- rotation tween ----
    if (c.tween) {
      const tw = c.tween;
      tw.t += dt / tw.dur;
      const k = Math.min(1, tw.t);
      c.p = tw.from + (tw.to - tw.from) * tw.ease(k);
      if (k >= 1) c.tween = null;
      busy = true;
    }
    // ---- user holds: pointer over the stage / keyboard focus / hover / drag keep the ring still and restart the idle timer ----
    if (c.hover || c.dragging || c.inside || c.focused || c.flip > 0.01 || c.flipTween) c.idle = 0;
    else c.idle += dt;

    // ---- auto-rotate ----
    const canAuto = autoRotate && !still && n > 1 && !assembling && !c.tween && c.idle >= (layoutInfo.mode === 'arc' ? 4 : AUTO_IDLE);
    if (canAuto && layoutInfo.mode === 'arc') {
      c.idle = 0;
      c.tween = { from: c.p, to: Math.round(c.p) >= n - 1 ? 0 : Math.round(c.p) + 1, t: 0, dur: 1.1, ease: easeInOut };
    } else if (canAuto) {
      if (!c.autoOn) {
        c.autoOn = true;
        c.autoBase = Math.floor(c.p);
        c.autoU = autoInv(c.p - c.autoBase);
        c.autoGain = 0;
      }
      c.autoGain = Math.min(1, c.autoGain + sdt.current / 1.4);
      const g = c.autoGain * c.autoGain * (3 - 2 * c.autoGain); // ease in after a pause
      c.autoU += (sdt.current / AUTO_T) * g;
      if (c.autoU >= 1) { c.autoU -= 1; c.autoBase += 1; }
      c.p = c.autoBase + autoF(c.autoU);
      busy = true;
    } else {
      c.autoOn = false;
    }
    // ---- flip tween (power2.inOut 0.9s) ----
    if (c.flipTween) {
      const ft = c.flipTween;
      ft.t += dt / 0.9;
      const k = Math.min(1, ft.t);
      c.flip = ft.from + (ft.to - ft.from) * easeInOut(k);
      if (k >= 1) c.flipTween = null;
      busy = true;
    }

    // ---- active index ----
    const pr = Math.round(c.p);
    const ai = layoutInfo.mode === 'arc' ? MathUtils.clamp(pr, 0, n - 1) : mod(pr, n);
    if (ai !== c.active) {
      c.active = ai;
      c.emitted = ai;
      if (c.flip > 0.01 || c.flipTween) c.flipTween = { from: c.flip, to: 0, t: 0 };
      if (!assembling) c.pulse = Math.max(c.pulse, 0.45);
      onActive(ai);
    }
    if (layoutInfo.mode === 'arc') c.p = MathUtils.clamp(c.p, -0.35, n - 1 + 0.35);
    else if (Math.abs(c.p) > 5000 && !c.tween) { const w = mod(c.p, n); c.autoBase += w - c.p; c.p = w; }

    // ---- charge / intensity ----
    hoverCharge.current = MathUtils.damp(hoverCharge.current, c.hover ? 1 : 0, 4, dt);
    if (c.pulse > 0) { c.pulse = Math.max(0, c.pulse - dt / 1.1); busy = true; }
    const charge = Math.max(c.charge, hoverCharge.current, c.pulse * 0.7);
    uniforms.uCharge.value = charge;
    chargeOut.current = charge;
    uniforms.uIntensity.value = c.intensity * (1 + 0.5 * charge);
    uniforms.uPointer.value.set(pointer.x, pointer.y);
    embersFade.current = 1 - MathUtils.smoothstep(c.flip, 0.05, 0.4);

    // ---- place the resident cards ----
    const p = c.p;
    const lm = layoutInfo.mode;
    const list = residentRef.current;
    const t = clock.current;
    const camZNow = camera.position.z;
    const camYNow = camY.current;
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      const g = slots.current[i];
      if (!g) continue;
      const lay = layouts[i];
      const raw = i - p;
      const o = lm === 'arc' ? raw : mod(raw + n / 2, n) - n / 2; // signed distance to the front, in cards
      const ao = Math.abs(o);
      let fade = 1;
      let px: number, py: number, pz: number, ry: number, rx = 0;
      const lift = 1 - smooth(0.3, 1.7, ao); // 1 on the front card: it rises to the centre of the stage and steps toward the camera
      if (lm === 'arc') {
        px = o * ARC_SPACING; py = 0; pz = -o * o * 0.14; ry = -o * 0.2;
        fade = 1 - smooth(1.6, 2.6, ao);
      } else {
        // 'ring': one layer. 'rings': even indices = front / lower layer, odd = back / upper layer, counter-rotating.
        const two = lm === 'rings';
        const ring = two ? i & 1 : 0;
        const a = two ? (ring === 0 ? o : -o) * 0.5 * (TAU / layoutInfo.counts[ring]) : o * (TAU / n);
        const R = layoutInfo.radius[ring];
        const ca = Math.cos(a);
        px = Math.sin(a) * R;
        py = layoutInfo.ringY[ring] * (1 - lift);
        pz = ca * R - R + layoutInfo.ringZ[ring] + lift * (two ? 1.1 : 0.5);
        // 3D: cards follow the ring but turn toward the camera (more so near the front), upper / lower layer tilts toward it too
        const face = Math.atan2(-px, camZNow - pz);
        ry = MathUtils.lerp(a, face, 0.35 + 0.5 * lift);
        rx = Math.atan2(py - camYNow, camZNow - pz) * 0.55;
        if (!still) { py += Math.sin(t * 0.7 + i * 1.7) * 0.03 * (1 - lift); ry += Math.sin(t * 0.45 + i * 2.3) * 0.02; }
        // far side of the ring is never drawn: only the visible arcs cost anything
        fade = smooth(0.1, 0.55, ca);
      }
      // residency edge: cards fade in/out before they are (un)mounted
      if (lm !== 'arc' && n > 2 * reach + 3) fade *= 1 - smooth(reach - 1.6, reach + 0.4, ao);

      // assemble: fly in from a scattered field, nearest the front first
      let sc = 1, rz = 0;
      if (asmT < ENTER_DUR + ENTER_SPREAD) {
        const delay = ENTER_SPREAD * Math.min(1, ao / Math.max(3, reach)) + hash1(i, 3) * 0.18;
        const q = MathUtils.clamp((asmT - delay) / ENTER_DUR, 0, 1);
        const e = 1 - Math.pow(1 - q, 4);
        const inv = 1 - e;
        px += (hash1(i, 1) - 0.5) * 16 * inv;
        py += ((hash1(i, 2) - 0.5) * 8 + 3.5) * inv;
        pz -= (14 + hash1(i, 4) * 10) * inv;
        ry += (hash1(i, 5) - 0.5) * 5 * inv;
        rz = (hash1(i, 6) - 0.5) * 3.2 * inv;
        sc = 0.35 + 0.65 * e;
        fade *= smooth(0, 0.55, q);
      }
      g.position.set(px, py, pz);
      g.rotation.set(rx, ry, rz);
      g.scale.setScalar(sc);
      lay.fade = fade;
      lay.flip = i === ai ? c.flip : 0;
      lay.focus = 1 - smooth(0.15, 0.9, ao);
      g.visible = fade > 0.01;
    }
    activeAnchor.current = slots.current[ai] ?? null;

    // ---- camera: further back on portrait/mobile so both layers fit; pointer parallax; dolly ----
    const aspect = size.width / Math.max(1, size.height);
    const fovTan = Math.tan((camera as unknown as { fov: number }).fov * Math.PI / 360);
    let base: number;
    if (lm === 'rings') {
      const need = Math.abs(layoutInfo.ringY[1]) + CARD_H * 0.5 * 0.95 + 0.3; // half height of both layers
      const halfW = mobile || aspect < 0.9 ? 1.95 : 3.1; // always show the front card plus its neighbours
      base = MathUtils.clamp(Math.max(need / fovTan, halfW / (fovTan * aspect)), 5.2, 13);
    } else {
      base = mobile || aspect < 0.9 ? Math.min(11, Math.max(6.4, 3.3 / (fovTan * aspect))) : Math.max(5.6, 3.9 / (fovTan * aspect));
    }
    c.camZ = base;
    const targetZ = base - c.dolly * (base - 3.4);
    camY.current = MathUtils.damp(camY.current, 0, 3, dt);
    camX.current = MathUtils.damp(camX.current, still ? 0 : pointer.x * 0.35, 3, dt);
    camera.position.x = camX.current;
    camera.position.y = camY.current + 0.1 + (still ? 0 : pointer.y * 0.12);
    camera.position.z = MathUtils.damp(camera.position.z, targetZ, 5, dt);
    camera.lookAt(look.set(0, camY.current, 0));

    if (still && (busy || Math.abs(camera.position.z - targetZ) > 0.005 || Math.abs(camY.current) > 0.005)) invalidate();
    if (busy) invalidate();
  });

  return (
    <>
      {resident.map((i) => (
        <Slot
          key={players[i].id}
          player={players[i]}
          index={i}
          layout={layouts[i]}
          shared={uniforms}
          formation={formation}
          still={still}
          prio={Math.abs(circ(i, center, n))}
          slots={slots}
          ctl={ctl}
          onHover={onHover}
          onClickCard={onClickCard}
        />
      ))}
      <CardEmbers
        anchor={activeAnchor}
        shared={uniforms}
        accent={tierColor[players[Math.min(activeState, n - 1)].tier]}
        count={EMBER_COUNT[preset.cardAura]}
        fade={embersFade}
        still={still}
      />
      {preset.bloom !== 'off' && <AuraPostFX mood="squad" charge={chargeOut} threshold={0.88} smoothing={0.1} />}
    </>
  );
}

// ---------------------------------------------------------------- scene
export const SquadRingScene = forwardRef<SquadRingHandle, SquadRingSceneProps>(function SquadRingScene(props, ref) {
  const {
    players, activeIndex, onActiveChange, onCardHover, onCardClick, onFlipChange, onReady, formation, drag = true,
    autoRotate = false, entrance = true, rings = 'auto', mobile: mobileProp, eventSource, paused = false, className = '',
  } = props;
  const n = players.length;
  const tier = useEffectiveQuality();
  const preset = QUALITY_PRESETS[tier];
  const reduced = useReducedMotion();
  const mobile = useIsMobile(mobileProp);
  const [supported, setSupported] = useState<boolean>(() => webglAvailable());
  const wrap = useRef<HTMLDivElement>(null);
  const active = useSceneActive(wrap, paused, n > 0);
  const [activeState, setActiveState] = useState(() => MathUtils.clamp(activeIndex ?? 0, 0, Math.max(0, n - 1)));

  const uniforms = useMemo(() => createAuraUniforms(), []);
  const chargeOut = useRef(0);
  const invalidateRef = useRef<(() => void) | null>(null);
  const ctl = useRef<Ctl>({
    p: activeIndex ?? 0, tween: null, flip: 0, flipTween: null, charge: 0, intensity: 1, dolly: 0, hover: false,
    dragging: false, active: activeIndex ?? 0, emitted: activeIndex ?? -1, idle: 0, n, camZ: 6,
    inside: false, focused: false, autoOn: false, autoBase: 0, autoU: 0, autoGain: 0, pulse: 0,
  });
  const cb = useRef({ onActiveChange, onCardClick, onFlipChange, onCardHover });
  cb.current = { onActiveChange, onCardClick, onFlipChange, onCardHover };

  const layoutInfo = useMemo(() => computeSquadLayout(n, { mobile, rings }), [n, mobile, rings]);
  const wake = useCallback(() => invalidateRef.current?.(), []);

  // keep p in range when the roster size changes
  useEffect(() => {
    const c = ctl.current;
    c.n = n;
    if (n > 0 && c.active > n - 1) { c.p = n - 1; c.active = n - 1; setActiveState(n - 1); }
    wake();
  }, [n, wake]);

  const rotateTo = useCallback((index: number, opts?: { duration?: number }) => {
    const c = ctl.current;
    if (n === 0) return;
    const idx = MathUtils.clamp(Math.round(index), 0, n - 1);
    let to = idx;
    if (layoutInfo.mode !== 'arc') {
      // shortest way round: nearest p' congruent to idx (mod n)
      to = c.p + mod(idx - c.p + n / 2, n) - n / 2;
      to = Math.round(to);
    }
    c.idle = 0;
    c.tween = { from: c.p, to, t: 0, dur: opts?.duration ?? 0.9, ease: easeInOut };
    wake();
  }, [n, layoutInfo.mode, wake]);

  const setFlip = useCallback((force?: boolean) => {
    const c = ctl.current;
    if (n === 0) return;
    const target = force ?? (c.flipTween ? c.flipTween.to < 0.5 : c.flip < 0.5) ? 1 : 0;
    if (target === (c.flipTween ? c.flipTween.to : Math.round(c.flip))) return;
    c.flipTween = { from: c.flip, to: target, t: 0 };
    c.idle = 0;
    cb.current.onFlipChange?.(target === 1, c.active);
    wake();
  }, [n, wake]);

  const controls = useMemo<SquadControls>(
    () => ({
      get rotation() { return ctl.current.p * ((Math.PI * 2) / Math.max(1, ctl.current.n)); },
      set rotation(v: number) { const c = ctl.current; c.tween = null; c.p = v / ((Math.PI * 2) / Math.max(1, c.n)); invalidateRef.current?.(); },
      get charge() { return ctl.current.charge; },
      set charge(v: number) { ctl.current.charge = v; invalidateRef.current?.(); },
      get intensity() { return ctl.current.intensity; },
      set intensity(v: number) { ctl.current.intensity = v; invalidateRef.current?.(); },
      get flip() { return ctl.current.flip; },
      set flip(v: number) { const c = ctl.current; c.flipTween = null; c.flip = v; invalidateRef.current?.(); },
      get dolly() { return ctl.current.dolly; },
      set dolly(v: number) { ctl.current.dolly = v; invalidateRef.current?.(); },
      uniforms,
      get step() { return (Math.PI * 2) / Math.max(1, ctl.current.n); },
      get count() { return ctl.current.n; },
    }),
    [uniforms],
  );

  useImperativeHandle(
    ref,
    () => ({
      rotateTo,
      setRotation: (rad) => { controls.rotation = rad; ctl.current.idle = 0; },
      getRotation: () => controls.rotation,
      getActiveIndex: () => ctl.current.active,
      flip: setFlip,
      setCharge: (v) => { controls.charge = v; },
      setIntensity: (v) => { controls.intensity = v; },
      getControls: () => controls,
    }),
    [rotateTo, setFlip, controls],
  );

  // controlled activeIndex (ignore echoes of our own emissions)
  useEffect(() => {
    if (activeIndex === undefined || n === 0) return;
    const c = ctl.current;
    if (activeIndex === c.emitted || activeIndex === c.active) return;
    rotateTo(activeIndex);
  }, [activeIndex, n, rotateTo]);

  const onActive = useCallback((i: number) => {
    const wasFlipped = ctl.current.flip > 0.01 || !!ctl.current.flipTween;
    // called from the render loop: the React update is deferred out of the frame (low-priority transition)
    queueMicrotask(() => startTransition(() => setActiveState(i)));
    cb.current.onActiveChange?.(i);
    if (wasFlipped) cb.current.onFlipChange?.(false, i);
  }, []);
  const onClickCard = useCallback((i: number) => {
    const c = ctl.current;
    const was = i === c.active;
    cb.current.onCardClick?.(i, was);
    if (was) setFlip();
    else rotateTo(i);
  }, [rotateTo, setFlip]);
  const onHover = useCallback((i: number | null) => { ctl.current.idle = 0; cb.current.onCardHover?.(i); }, []);

  // ---- built-in drag: inertia + snap ----
  useEffect(() => {
    const el = wrap.current;
    if (!el || !drag || n < 2) return;
    let id = -1, startX = 0, startP = 0, lastX = 0, lastT = 0, vel = 0, moved = false;
    const pxPerStep = () => Math.max(60, (el.clientHeight * CARD_W) / (0.7279 * ctl.current.camZ) * 1.15);
    const down = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      id = e.pointerId; startX = lastX = e.clientX; lastT = performance.now(); startP = ctl.current.p; vel = 0; moved = false;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 6) {
        moved = true;
        ctl.current.dragging = true;
        ctl.current.tween = null;
        try { el.setPointerCapture(id); } catch { /* ignore */ }
        el.style.cursor = 'grabbing';
      }
      if (!moved) return;
      const now = performance.now();
      const dt = Math.max(1, now - lastT) / 1000;
      vel = vel * 0.7 + (-(e.clientX - lastX) / pxPerStep() / dt) * 0.3;
      lastX = e.clientX; lastT = now;
      ctl.current.p = startP - dx / pxPerStep();
      ctl.current.idle = 0;
      wake();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      el.style.cursor = 'grab';
      if (!moved) return;
      ctl.current.dragging = false;
      const c = ctl.current;
      const target = Math.round(c.p + MathUtils.clamp(vel, -12, 12) * 0.25);
      const to = layoutInfo.mode === 'arc' ? MathUtils.clamp(target, 0, n - 1) : target;
      c.tween = { from: c.p, to, t: 0, dur: 0.85, ease: easeOut3 };
      wake();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, [drag, n, layoutInfo.mode, wake]);

  const source = eventSource && 'current' in eventSource ? eventSource.current ?? undefined : eventSource;
  // ---- auto-rotate holds: pointer inside the stage / carousel, keyboard focus inside the carousel ----
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    // hover holds only over the 3D stage itself (not the whole section / buttons); touch never latches it
    const hosts = new Set<HTMLElement>([el]);
    if (source) hosts.add(source);
    const group = el.closest<HTMLElement>('[role="group"], [data-testid="squad-carousel"]');
    const c = ctl.current;
    const enter = (e: Event) => { if ((e as PointerEvent).pointerType === 'touch') return; c.inside = true; c.idle = 0; };
    const leave = () => { c.inside = false; c.idle = 0; };
    // only KEYBOARD focus holds the drift; clicking a button / the stage with a mouse or finger must not freeze it forever
    const fin = (e: Event) => { if ((e.target as HTMLElement).matches?.(':focus-visible')) { c.focused = true; c.idle = 0; } };
    const fout = () => { c.focused = false; c.idle = 0; };
    if (group) { group.addEventListener('focusin', fin); group.addEventListener('focusout', fout); }
    hosts.forEach((h) => {
      h.addEventListener('pointerenter', enter);
      h.addEventListener('pointerleave', leave);
    });
    return () => {
      hosts.forEach((h) => {
        h.removeEventListener('pointerenter', enter);
        h.removeEventListener('pointerleave', leave);
      });
      if (group) { group.removeEventListener('focusin', fin); group.removeEventListener('focusout', fout); }
    };
  }, [source, n > 0, supported]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { document.body.style.cursor = ''; }, []);
  useEffect(() => { if (!active) ctl.current.idle = 0; }, [active]); // idle timer restarts when it scrolls back in

  if (n === 0) return null;
  if (!supported) return <SquadRingFallback players={players} activeIndex={activeState} className={`absolute inset-0 ${className}`} />;

  const still = reduced;
  const frameloop = active && !still ? 'always' : 'demand';

  return (
    <div
      ref={wrap}
      aria-hidden="true"
      className={className}
      style={{ position: 'absolute', inset: 0, touchAction: 'pan-y', cursor: drag && n > 1 ? 'grab' : undefined }}
    >
      {preset.bloom === 'off' && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(ellipse at 50% 55%, color-mix(in srgb, var(--aura-1) 30%, transparent) 0%, transparent 55%)' }}
        />
      )}
      <SceneBoundary fallback={<SquadRingFallback players={players} activeIndex={activeState} className="absolute inset-0" />} onError={() => setSupported(false)}>
        <Canvas
          frameloop={frameloop}
          dpr={[1, tier === 'low' ? 1.5 : 2]}
          camera={{ position: [0, 0.25, 6], fov: 40, near: 0.1, far: 80 }}
          gl={{ antialias: preset.bloom === 'off', alpha: true, powerPreference: 'high-performance', stencil: false }}
          eventSource={source}
          eventPrefix="client"
          style={{ position: 'absolute', inset: 0 }}
          onCreated={({ invalidate }) => { invalidateRef.current = invalidate; invalidate(); onReady?.(); }}
        >
          <AdaptiveQuality floor={1.25} />
          <Rig
            players={players}
            layoutInfo={layoutInfo}
            ctl={ctl}
            uniforms={uniforms}
            chargeOut={chargeOut}
            still={still}
            mobile={mobile}
            formation={formation ?? club.defaultFormation}
            autoRotate={autoRotate && active}
            entrance={entrance && !reduced}
            activeState={activeState}
            onActive={onActive}
            onHover={onHover}
            onClickCard={onClickCard}
          />
        </Canvas>
      </SceneBoundary>
    </div>
  );
});

export default SquadRingScene;
