/**
 * PitchScene — /tactics 3D formation board (§5.3). Lazy-load this module; it pulls in three.js.
 *
 * <PitchScene ref={ref} formation={f} assignments={slots} selectedSlot={sel} onSlotClick={...} onTokenDrop={...} />
 *
 * Props (the scene never imports players or data; everything is passed in)
 *   formation       { slots: FormationSlot[] }  slot.x 0..1 left->right, slot.y 0..1 own goal -> opponent goal.
 *                   Changing it (different slots) auto-animates tokens along curved paths (see autoMove).
 *   assignments     (Player | undefined)[]  slot index -> player. undefined = empty slot (dashed outline + role label).
 *   selectedSlot    number | null           pulsing / lifted token.
 *   onSlotClick     (slotIndex)             tap / click on a token or an empty slot (works with touch: tap-select-tap-slot).
 *   onTokenDrop     (slotIndex, info)       fired when something is dropped ON slotIndex:
 *                     - a token dragged on the pitch (mouse):          info = { source: 'pitch', fromSlot }
 *                     - an HTML5 drag from a DOM bench list:           info = { source: 'external', dataTransfer, playerId }
 *                       (playerId = dataTransfer 'application/x-aura-player' || 'text/plain'; make the bench item draggable).
 *                   The parent decides what a drop means (swap assignments) and passes new `assignments` back.
 *   cameraPreset    'broadcast' | 'top-down' | 'behind-goal'  (default: broadcast on desktop, top-down on mobile).
 *                   Changing the prop animates; `handle.setCameraPreset` does the same imperatively.
 *   orientation     'auto' | 'portrait' | 'landscape'  pitch orientation for top-down/broadcast (auto: portrait when canvas is taller than wide).
 *   autoMove        true (default). Formation prop change -> moveTokens(formation.slots). Set false to drive moves yourself.
 *   customMove      (tokens, slots, opts) => void | Promise<void>  REPLACES the built-in curved-path tween: the Animation Engineer
 *                   passes a GSAP implementation here (tween token.position.x/z; the scene redraws every frame).
 *   interactive     false = no pointer handling (display only). paused, mobile (force), className, eventSource, onReady.
 *
 * PitchSceneHandle
 *   setCameraPreset(name, { duration = 1.1 })  eased (cubic in/out) camera move; duration 0 = cut.
 *   getCameraPreset()
 *   moveTokens(newSlots, { duration = 0.9, stagger = 0.035, curve = 0.28 }) => Promise<void>   built-in quadratic-bezier tween
 *                   (perpendicular bulge + small hop, staggered). Under reduced motion it snaps.
 *   getTokens(): TokenState[]   LIVE token objects { position: Vector3 (x,z world), offset, appear, scale, hover, selected }.
 *   slotToWorld(slot) / pickSlotAt(clientX, clientY, radius?) -> slot index | -1
 *   setCharge(v) / setIntensity(v) / getControls() -> live { charge, intensity, uniforms }
 *
 * Mobile: portrait pitch (tall), top-down default, bigger tap targets (cards ~46px), pointer drag disabled for touch
 *   (tap-select-tap-slot), canvas touch-action pan-y. LOW tier: no cones / motes / PostFX (CSS glow), smaller glyph atlas.
 * frameloop 'demand' off-screen / hidden / reduced-motion. No WebGL -> <PitchFallback/> (SVG, slots are buttons).
 * Exports: PitchScene (default + named), PitchFallback, types.
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import type { DragEvent, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Color, MathUtils, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { palette, tierColor } from '@/motion/palette';
import type { Formation, FormationSlot } from '@/types/formation';
import type { Player } from '@/types/player';
import { PitchFallback } from '../fallbacks';
import { createAuraUniforms } from '../uniforms';
import type { AuraUniforms } from '../uniforms';
import { AuraPostFX } from '../effects/AuraPostFX';
import { Motes } from '../objects/Motes';
import { Pitch, StadiumLights, slotKey, slotToWorld } from '../objects/Pitch';
import { PlayerTokens, ROLE_CELLS, createToken, numberCell } from '../objects/PlayerToken';
import type { TokenState, TokenVisual } from '../objects/PlayerToken';
import { SceneCanvas } from '../utils/SceneCanvas';
import type { SceneCtx } from '../utils/SceneCanvas';
import { computePose, copyPose, easeInOutCubic, newPose } from '../utils/pitchCamera';
import type { CameraPreset, Pose } from '../utils/pitchCamera';

export { PitchFallback };
export type { CameraPreset, TokenState };

export interface TokenDropInfo {
  source: 'pitch' | 'external';
  fromSlot?: number;
  dataTransfer?: DataTransfer | null;
  playerId?: string;
}
export interface MoveOptions { duration?: number; stagger?: number; curve?: number }
export type CustomMove = (tokens: TokenState[], slots: FormationSlot[], opts: Required<Pick<MoveOptions, 'duration' | 'stagger'>>) => void | Promise<void>;

export interface PitchControls { charge: number; intensity: number; readonly uniforms: AuraUniforms }
export interface PitchSceneHandle {
  setCameraPreset: (name: CameraPreset, opts?: { duration?: number }) => void;
  getCameraPreset: () => CameraPreset;
  moveTokens: (slots: FormationSlot[], opts?: MoveOptions) => Promise<void>;
  getTokens: () => TokenState[];
  slotToWorld: (slot: { x: number; y: number }) => Vector3;
  pickSlotAt: (clientX: number, clientY: number, radius?: number) => number;
  setCharge: (v: number) => void;
  setIntensity: (v: number) => void;
  getControls: () => PitchControls;
}
export interface PitchSceneProps {
  formation: Pick<Formation, 'slots'>;
  assignments?: (Player | undefined)[];
  selectedSlot?: number | null;
  onSlotClick?: (slotIndex: number) => void;
  onTokenDrop?: (slotIndex: number, info: TokenDropInfo) => void;
  cameraPreset?: CameraPreset;
  orientation?: 'auto' | 'portrait' | 'landscape';
  autoMove?: boolean;
  customMove?: CustomMove;
  interactive?: boolean;
  className?: string;
  paused?: boolean;
  mobile?: boolean;
  eventSource?: HTMLElement | RefObject<HTMLElement>;
  onReady?: () => void;
}

interface Api {
  pick: (cx: number, cy: number, radius: number) => number;
  point: (cx: number, cy: number, out: Vector3) => boolean;
}
interface Ctl {
  charge: number;
  intensity: number;
  press: null | { slot: number; x: number; y: number; type: string; drag: boolean; id: number };
}
interface Tw { from: Vector3; to: Vector3; ctrl: Vector3; delay: number; dur: number; t: number; on: boolean }

const FLOAT_Y = 0.34;
const noopApi: Api = { pick: () => -1, point: () => false };

// ------------------------------------------------------------------ rig (inside Canvas)
interface RigProps {
  ctx: SceneCtx;
  formation: Pick<Formation, 'slots'>;
  assignments: (Player | undefined)[];
  uniforms: AuraUniforms;
  ctl: { current: Ctl };
  api: { current: Api };
  tokensRef: { current: TokenState[] };
  selected: { current: number };
  hover: { current: number };
  drag: { current: number };
  select: { value: number };
  chargeOut: { current: number };
  preset: CameraPreset;
  portraitMode: 'auto' | 'portrait' | 'landscape';
  autoMove: boolean;
  customMove?: CustomMove;
  moveRef: { current: (slots: FormationSlot[], o?: MoveOptions) => Promise<void> };
  camRef: { current: (p: CameraPreset, o?: { duration?: number }) => void };
  curPreset: { current: CameraPreset };
}

function PitchRig({
  ctx, formation, assignments, uniforms, ctl, api, tokensRef, selected, hover, drag, select, chargeOut, preset, portraitMode,
  autoMove, customMove, moveRef, camRef, curPreset,
}: RigProps) {
  const { camera, gl, size, invalidate } = useThree();
  const { still, mobile, detail, tier } = ctx;
  const slots = formation.slots;
  const n = slots.length;

  // ---- tokens (stable per slot count) + visuals
  const tokens = useMemo(() => {
    const arr: TokenState[] = [];
    for (let i = 0; i < n; i++) {
      const t = createToken(i);
      slotToWorld(slots[i], t.position);
      t.appear = still ? 1 : 0;
      arr.push(t);
    }
    return arr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  tokensRef.current = tokens;
  const visuals = useRef<TokenVisual[]>([]);
  const sigRef = useRef(slots.map(slotKey).join('|'));

  useEffect(() => {
    const v: TokenVisual[] = [];
    for (let i = 0; i < n; i++) {
      const p = assignments[i];
      v.push({
        color: new Color(p ? tierColor[p.tier] : palette.aura2),
        numberCell: p ? numberCell(p.jerseyNumber) : 0,
        roleCell: ROLE_CELLS[slots[i].role] ?? 100,
        filled: !!p,
      });
    }
    visuals.current = v;
    invalidate();
  }, [assignments, slots, n, invalidate]);

  // ---- token move tweens
  const tweens = useRef<Tw[]>([]);
  const moveDone = useRef<(() => void) | null>(null);
  const targetSlots = useRef<FormationSlot[]>(slots);

  const moveTokens = useCallback(
    (to: FormationSlot[], o: MoveOptions = {}): Promise<void> => {
      const duration = o.duration ?? 0.9;
      const stagger = o.stagger ?? 0.035;
      const curve = o.curve ?? 0.28;
      targetSlots.current = to;
      moveDone.current?.();
      moveDone.current = null;
      if (customMove) {
        tweens.current = [];
        const r = customMove(tokens, to, { duration, stagger });
        invalidate();
        return Promise.resolve(r);
      }
      const dest = new Vector3();
      const list: Tw[] = [];
      for (let i = 0; i < Math.min(tokens.length, to.length); i++) {
        const from = tokens[i].position.clone();
        slotToWorld(to[i], dest);
        const mid = from.clone().add(dest).multiplyScalar(0.5);
        const dir = dest.clone().sub(from);
        const perp = new Vector3(-dir.z, 0, dir.x).multiplyScalar(curve * (i % 2 ? 1 : -1));
        list.push({ from, to: dest.clone(), ctrl: mid.add(perp), delay: i * stagger, dur: duration, t: 0, on: true });
      }
      if (still || duration <= 0) {
        list.forEach((w, i) => tokens[i].position.copy(w.to));
        tweens.current = [];
        invalidate();
        return Promise.resolve();
      }
      tweens.current = list;
      invalidate();
      return new Promise<void>((res) => { moveDone.current = res; });
    },
    [customMove, tokens, still, invalidate],
  );
  useEffect(() => { moveRef.current = moveTokens; }, [moveRef, moveTokens]);

  useEffect(() => {
    const sig = slots.map(slotKey).join('|');
    if (sig === sigRef.current) return;
    sigRef.current = sig;
    if (autoMove) void moveTokens(slots);
  }, [slots, autoMove, moveTokens]);

  // ---- camera
  const aspect = size.width / Math.max(1, size.height);
  const portrait = portraitMode === 'auto' ? aspect < 1 : portraitMode === 'portrait';
  const cam = useRef({ from: newPose(), to: newPose(), cur: newPose(), t: 1, dur: 1, running: false, key: '' });
  const look = useMemo(() => new Vector3(), []);

  const applyPose = useCallback((p: Pose) => {
    const c = camera as import('three').PerspectiveCamera;
    c.position.copy(p.pos);
    c.up.copy(p.up);
    c.fov = p.fov;
    c.lookAt(p.target);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }, [camera]);

  const setPreset = useCallback((name: CameraPreset, o: { duration?: number } = {}) => {
    const s = cam.current;
    curPreset.current = name;
    computePose(name, aspect, portrait, s.to);
    s.key = `${name}|${portrait}|${aspect.toFixed(2)}`;
    const dur = still ? 0 : o.duration ?? 1.1;
    if (dur <= 0) { copyPose(s.cur, s.to); applyPose(s.cur); s.running = false; s.t = 1; }
    else { copyPose(s.from, s.cur); s.t = 0; s.dur = dur; s.running = true; }
    invalidate();
  }, [aspect, portrait, still, applyPose, curPreset, invalidate]);
  useEffect(() => { camRef.current = setPreset; }, [camRef, setPreset]);

  // initial pose + prop-driven preset changes / resize refits
  const first = useRef(true);
  useEffect(() => {
    const s = cam.current;
    if (first.current) {
      first.current = false;
      computePose(preset, aspect, portrait, s.cur);
      copyPose(s.to, s.cur);
      s.key = `${preset}|${portrait}|${aspect.toFixed(2)}`;
      curPreset.current = preset;
      applyPose(s.cur);
      invalidate();
      return;
    }
    const key = `${preset}|${portrait}|${aspect.toFixed(2)}`;
    if (key === s.key) return;
    const presetChanged = preset !== curPreset.current;
    setPreset(preset, { duration: presetChanged ? 1.1 : 0.35 });
  }, [preset, portrait, aspect, setPreset, applyPose, curPreset, invalidate]);

  // ---- picking
  const ray = useMemo(() => new Raycaster(), []);
  const ndc = useMemo(() => new Vector2(), []);
  const plane = useMemo(() => new Plane(new Vector3(0, 1, 0), -FLOAT_Y), []);
  const hit = useMemo(() => new Vector3(), []);
  useEffect(() => {
    const point = (cx: number, cy: number, out: Vector3) => {
      const r = gl.domElement.getBoundingClientRect();
      if (r.width === 0) return false;
      ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      camera.updateMatrixWorld();
      ray.setFromCamera(ndc, camera);
      return !!ray.ray.intersectPlane(plane, out);
    };
    api.current = {
      point,
      pick: (cx, cy, radius) => {
        if (!point(cx, cy, hit)) return -1;
        let best = -1; let bd = radius * radius;
        for (let i = 0; i < tokens.length; i++) {
          const dx = tokens[i].position.x - hit.x; const dz = tokens[i].position.z - hit.z;
          const d = dx * dx + dz * dz;
          if (d < bd) { bd = d; best = i; }
        }
        return best;
      },
    };
    return () => { api.current = noopApi; };
  }, [api, gl, camera, ray, ndc, plane, hit, tokens]);

  // ---- per-frame
  const clock = useRef(2);
  const introT = useRef(0);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const c = ctl.current;
    if (!still) clock.current += dt;
    uniforms.uTime.value = clock.current;
    uniforms.uCharge.value = c.charge;
    uniforms.uIntensity.value = c.intensity;
    chargeOut.current = c.charge;
    select.value += ((drag.current >= 0 ? 1 : 0) - select.value) * (1 - Math.exp(-6 * dt));
    let busy = false;

    // intro: tokens drop in, staggered
    if (introT.current < 1 + n * 0.06) {
      introT.current += still ? 10 : dt;
      for (let i = 0; i < n; i++) tokens[i].appear = MathUtils.clamp((introT.current - i * 0.06) / 0.7, 0, 1);
      busy = true;
    }

    // move tweens (built-in curved path)
    const tw = tweens.current;
    if (tw.length) {
      let alive = 0;
      for (let i = 0; i < tw.length; i++) {
        const w = tw[i];
        if (!w.on) continue;
        w.t += dt;
        const k = MathUtils.clamp((w.t - w.delay) / w.dur, 0, 1);
        if (w.t < w.delay) { alive++; continue; }
        const e = easeInOutCubic(k);
        const a = (1 - e) * (1 - e); const b = 2 * (1 - e) * e; const cc = e * e;
        tokens[i].position.set(
          a * w.from.x + b * w.ctrl.x + cc * w.to.x, 0, a * w.from.z + b * w.ctrl.z + cc * w.to.z,
        );
        if (k >= 1) w.on = false; else alive++;
      }
      busy = true;
      if (!alive) { tweens.current = []; moveDone.current?.(); moveDone.current = null; }
    }

    // drag offset easing back to the slot
    for (let i = 0; i < n; i++) {
      const o = tokens[i].offset;
      if (i !== drag.current && (o.x !== 0 || o.z !== 0)) {
        const k = Math.exp(-16 * dt);
        o.x *= k; o.z *= k;
        if (Math.abs(o.x) + Math.abs(o.z) < 0.002) o.set(0, 0, 0);
        busy = true;
      }
    }

    // camera tween
    const s = cam.current;
    if (s.running) {
      s.t += dt / s.dur;
      const e = easeInOutCubic(Math.min(1, s.t));
      s.cur.pos.lerpVectors(s.from.pos, s.to.pos, e);
      look.lerpVectors(s.from.target, s.to.target, e);
      s.cur.target.copy(look);
      s.cur.up.lerpVectors(s.from.up, s.to.up, e).normalize();
      s.cur.fov = MathUtils.lerp(s.from.fov, s.to.fov, e);
      applyPose(s.cur);
      if (s.t >= 1) { s.running = false; copyPose(s.cur, s.to); applyPose(s.cur); }
      busy = true;
    }
    if (still && busy) invalidate();
  });

  const bloomOn = tier !== 'low';
  return (
    <>
      <color attach="background" args={[palette.void]} />
      <fogExp2 attach="fog" args={[palette.void, 0.028]} />
      <Pitch uniforms={uniforms} detail={detail.detail} select={select} />
      <StadiumLights uniforms={uniforms} enabled={detail.cones} />
      <Motes uniforms={uniforms} count={detail.motes} box={[16, 4.5, 20]} size={14} />
      <PlayerTokens
        tokens={tokens}
        visuals={visuals}
        uniforms={uniforms}
        atlasCell={detail.atlasCell}
        cardSize={mobile ? 1.05 : 0.7}
        floatY={FLOAT_Y}
        glowRadius={mobile ? 0.5 : 0.42}
        selectedSlot={selected}
        hoverSlot={hover}
        dragSlot={drag}
        still={still}
        onBusy={still ? invalidate : undefined}
      />
      {bloomOn && <AuraPostFX mood="tactics" charge={chargeOut} />}
    </>
  );
}

// ------------------------------------------------------------------ scene
export const PitchScene = forwardRef<PitchSceneHandle, PitchSceneProps>(function PitchScene(
  {
    formation, assignments = [], selectedSlot = null, onSlotClick, onTokenDrop, cameraPreset, orientation = 'auto', autoMove = true,
    customMove, interactive = true, className = '', paused, mobile, eventSource, onReady,
  },
  ref,
) {
  const uniforms = useMemo(() => createAuraUniforms(), []);
  const ctl = useRef<Ctl>({ charge: 0, intensity: 1, press: null });
  const api = useRef<Api>(noopApi);
  const tokensRef = useRef<TokenState[]>([]);
  const selected = useRef(-1);
  const hover = useRef(-1);
  const drag = useRef(-1);
  const select = useMemo(() => ({ value: 0 }), []);
  const chargeOut = useRef(0);
  const moveRef = useRef<RigProps['moveRef']['current']>(() => Promise.resolve());
  const camRef = useRef<RigProps['camRef']['current']>(() => undefined);
  const curPreset = useRef<CameraPreset>('broadcast');
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const invalidateRef = useRef<() => void>(() => undefined);

  useEffect(() => { selected.current = selectedSlot ?? -1; invalidateRef.current(); }, [selectedSlot]);

  const controls = useMemo<PitchControls>(
    () => new Proxy({} as PitchControls, {
      get: (_t, k: string) => (k === 'uniforms' ? uniforms : (ctl.current as unknown as Record<string, unknown>)[k]),
      set: (_t, k: string, v) => { (ctl.current as unknown as Record<string, unknown>)[k] = v; invalidateRef.current(); return true; },
    }),
    [uniforms],
  );

  useImperativeHandle(ref, () => ({
    setCameraPreset: (name, o) => camRef.current(name, o),
    getCameraPreset: () => curPreset.current,
    moveTokens: (slots, o) => moveRef.current(slots, o),
    getTokens: () => tokensRef.current,
    slotToWorld: (slot) => slotToWorld(slot, new Vector3()),
    pickSlotAt: (x, y, r = 0.55) => api.current.pick(x, y, r),
    setCharge: (v) => { ctl.current.charge = MathUtils.clamp(v, 0, 1); invalidateRef.current(); },
    setIntensity: (v) => { ctl.current.intensity = Math.max(0, v); invalidateRef.current(); },
    getControls: () => controls,
  }), [controls]);

  // ---- pointer / drag handlers (DOM; picking via the rig's raycast against the card plane)
  const tapR = (e: { pointerType?: string }) => (e.pointerType === 'touch' ? 0.8 : 0.55);
  const hitPoint = useMemo(() => new Vector3(), []);

  const onPointerMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const c = ctl.current;
    const tokens = tokensRef.current;
    if (c.press && e.pointerType !== 'touch') {
      const moved = Math.hypot(e.clientX - c.press.x, e.clientY - c.press.y);
      if (!c.press.drag && moved > 6 && onTokenDrop) { c.press.drag = true; drag.current = c.press.slot; }
      if (c.press.drag && api.current.point(e.clientX, e.clientY, hitPoint)) {
        const tk = tokens[c.press.slot];
        tk.offset.set(hitPoint.x - tk.position.x, 0, hitPoint.z - tk.position.z);
        // drop-target highlight: nearest OTHER slot
        let best = -1; let bd = 0.8 * 0.8;
        for (let i = 0; i < tokens.length; i++) {
          if (i === c.press.slot) continue;
          const dx = tokens[i].position.x - hitPoint.x; const dz = tokens[i].position.z - hitPoint.z;
          const d = dx * dx + dz * dz;
          if (d < bd) { bd = d; best = i; }
        }
        hover.current = best;
        invalidateRef.current();
        return;
      }
    }
    if (e.pointerType === 'touch') return;
    const h = api.current.pick(e.clientX, e.clientY, tapR(e));
    if (h !== hover.current) {
      hover.current = h;
      if (wrapRef.current) wrapRef.current.style.cursor = h >= 0 ? 'pointer' : '';
      invalidateRef.current();
    }
  }, [interactive, onTokenDrop, hitPoint]);

  const onPointerDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactive || e.button !== 0) return;
    const slot = api.current.pick(e.clientX, e.clientY, tapR(e));
    ctl.current.press = slot >= 0 ? { slot, x: e.clientX, y: e.clientY, type: e.pointerType, drag: false, id: e.pointerId } : null;
    if (slot >= 0 && e.pointerType !== 'touch') {
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
    }
  }, [interactive]);

  const endPress = useCallback(() => { ctl.current.press = null; drag.current = -1; }, []);

  const onPointerUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const p = ctl.current.press;
    if (!p) return;
    if (p.drag) {
      const target = hover.current;
      const from = p.slot;
      endPress();
      hover.current = -1;
      if (target >= 0 && target !== from) onTokenDrop?.(target, { source: 'pitch', fromSlot: from });
    } else {
      endPress();
      const slot = api.current.pick(e.clientX, e.clientY, tapR(e));
      if (slot >= 0 && slot === p.slot) onSlotClick?.(slot);
    }
    invalidateRef.current();
  }, [interactive, onSlotClick, onTokenDrop, endPress]);

  const onPointerLeave = useCallback(() => {
    if (!ctl.current.press) { hover.current = -1; if (wrapRef.current) wrapRef.current.style.cursor = ''; invalidateRef.current(); }
  }, []);
  const onPointerCancel = useCallback(() => { endPress(); hover.current = -1; invalidateRef.current(); }, [endPress]);

  const onDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!interactive || !onTokenDrop) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const h = api.current.pick(e.clientX, e.clientY, 0.9);
    if (h !== hover.current) { hover.current = h; invalidateRef.current(); }
  }, [interactive, onTokenDrop]);
  const onDragLeave = useCallback(() => { hover.current = -1; invalidateRef.current(); }, []);
  const onDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!interactive || !onTokenDrop) return;
    e.preventDefault();
    const slot = api.current.pick(e.clientX, e.clientY, 0.9);
    hover.current = -1;
    invalidateRef.current();
    if (slot < 0) return;
    const dt = e.dataTransfer;
    const playerId = dt?.getData('application/x-aura-player') || dt?.getData('text/plain') || undefined;
    onTokenDrop(slot, { source: 'external', dataTransfer: dt, playerId });
  }, [interactive, onTokenDrop]);

  const fallback = <PitchFallback formation={formation} assignments={assignments} selectedSlot={selectedSlot} onSlotClick={onSlotClick} className="absolute inset-0" />;

  return (
    <SceneCanvas
      name="pitch"
      className={className}
      fallback={fallback}
      camera={{ position: [0, 9, 9], fov: 38, far: 140 }}
      paused={paused}
      mobile={mobile}
      eventSource={eventSource}
      lowGlow="radial-gradient(ellipse at 50% 55%, color-mix(in srgb, var(--aura-1) 28%, transparent) 0%, transparent 60%)"
      wrapRef={wrapRef}
      wrapStyle={{ touchAction: 'pan-y' }}
      wrapProps={interactive ? { onPointerMove, onPointerDown, onPointerUp, onPointerLeave, onPointerCancel, onDragOver, onDragLeave, onDrop } : undefined}
      onCreated={({ invalidate }) => { invalidateRef.current = invalidate; }}
      onReady={onReady}
    >
      {(ctx) => (
          <PitchRig
            ctx={ctx}
            formation={formation}
            assignments={assignments}
            uniforms={uniforms}
            ctl={ctl}
            api={api}
            tokensRef={tokensRef}
            selected={selected}
            hover={hover}
            drag={drag}
            select={select}
            chargeOut={chargeOut}
            preset={cameraPreset ?? (ctx.mobile ? 'top-down' : 'broadcast')}
            portraitMode={orientation}
            autoMove={autoMove}
            customMove={customMove}
            moveRef={moveRef}
            camRef={camRef}
            curPreset={curPreset}
          />
      )}
    </SceneCanvas>
  );
});

export default PitchScene;
