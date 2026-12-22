/**
 * TrophyScene — /trophies 3D glass cabinet (§5.4). Lazy-load this module; it pulls in three.js.
 *
 * <TrophyScene ref={ref} trophies={trophies} selectedIndex={sel} onHover={setHover} onSelect={setSel} />
 *
 * Props
 *   trophies        Trophy[] from the parent (types/trophy). 0 trophies -> empty cabinet (dim shelf + 3 ghost plinths); the DOM
 *                   shows the "empty" copy. Any N: rows of `perRow` (desktop 4 / mobile 2), last row centred, camera auto-fits.
 *   selectedIndex   number | null (controlled). Omit for uncontrolled (click toggles). The selected trophy stays lifted + spotlit.
 *   onHover         (index | null)   pointer over a trophy (desktop). Hover also lifts / spins it and intensifies the spotlight.
 *   onSelect        (index | null)   click / tap. Clicking the selected one again emits null.
 *   perRow, paused, mobile, className, eventSource, onReady
 *
 * TrophyHandle
 *   select(i|null) / hover(i|null)         programmatic (no callbacks fired)
 *   getScreenPos(i) -> {x,y} | null        CSS px relative to the canvas top-left (anchor the info panel to it)
 *   setCharge(v) / setIntensity(v) / getControls() -> live { charge, intensity, uniforms }
 *
 * Look: gold MeshPhysicalMaterial lit by a procedural env (drei Lightformers, one-shot cube), glass shelves with glowing edges,
 * one moving spotlight + additive light shaft that follows the active trophy, dust motes. PostFX mood 'trophy' (1.1 / 0.3).
 * Tiers: LOW = no PostFX (CSS glow), no motes, 24-segment lathes, no clearcoat, 32px env. Reduced motion: no spin / bob (lift still applies).
 * frameloop 'demand' off-screen. No WebGL -> <TrophyFallback/>. Exports: TrophyScene (default + named), TrophyFallback.
 */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import {
  AdditiveBlending, BoxGeometry, Color, CylinderGeometry, DoubleSide, EdgesGeometry, Group, InstancedMesh, LineBasicMaterial, MathUtils,
  Matrix4, MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Quaternion, ShaderMaterial, SpotLight, Vector3,
} from 'three';
import { palette } from '@/motion/palette';
import { fxTrophy } from '@/motion/tokens';
import type { TrophyDrive } from '@/motion/timelines/types';
import type { Trophy as TrophyData } from '@/types/trophy';
import { TrophyFallback } from '../fallbacks';
import { createAuraUniforms } from '../uniforms';
import type { AuraUniforms } from '../uniforms';
import { shaders } from '../shaders';
import { AuraPostFX } from '../effects/AuraPostFX';
import { Motes } from '../objects/Motes';
import { Pedestal } from '../objects/Pedestal';
import { Trophy, TROPHY_HEIGHT } from '../objects/Trophy';
import { TrophyEnvironment } from '../objects/TrophyEnv';
import { SceneCanvas } from '../utils/SceneCanvas';
import type { SceneCtx } from '../utils/SceneCanvas';

export { TrophyFallback };

export interface TrophyControls { charge: number; intensity: number; readonly uniforms: AuraUniforms }
export interface TrophyHandle {
  select: (i: number | null) => void;
  hover: (i: number | null) => void;
  getScreenPos: (i: number) => { x: number; y: number } | null;
  setCharge: (v: number) => void;
  setIntensity: (v: number) => void;
  getControls: () => TrophyControls;
  /** Live, stable-identity array (one per trophy, same order as `trophies`). Calling this hands lift / spin / spot / charge to the caller (motion engine). */
  getTrophies: () => TrophyDrive[];
  invalidate: () => void;
}
export interface TrophySceneProps {
  trophies: TrophyData[];
  selectedIndex?: number | null;
  onHover?: (index: number | null) => void;
  onSelect?: (index: number | null) => void;
  perRow?: number;
  className?: string;
  paused?: boolean;
  mobile?: boolean;
  eventSource?: HTMLElement | RefObject<HTMLElement>;
  onReady?: () => void;
}

const SPACING = 2.5;
const ROW_H = 3.2;
const PLINTH_H = 0.2;

export interface CabinetLayout { cols: number; rows: number; width: number; height: number; positions: Vector3[]; shelfY: number[] }
/** Pure layout (exported for tests): trophy base positions (on top of the plinth) + shelf heights. */
export function trophyLayout(count: number, perRow: number): CabinetLayout {
  const n = Math.max(count, 0);
  const cols = Math.max(1, Math.min(perRow, Math.max(n, 3)));
  const rows = Math.max(1, Math.ceil(n / cols));
  const positions: Vector3[] = [];
  const shelfY: number[] = [];
  for (let r = 0; r < rows; r++) {
    const inRow = Math.min(cols, n - r * cols);
    const y = -r * ROW_H;
    shelfY.push(y);
    for (let c = 0; c < Math.max(inRow, 0); c++) positions.push(new Vector3((c - (inRow - 1) / 2) * SPACING, y + PLINTH_H, 0));
  }
  return { cols, rows, width: cols * SPACING + 0.8, height: rows * ROW_H, positions, shelfY };
}

interface Ctl { charge: number; intensity: number; hover: number; sel: number }
interface DriveState { arr: TrophyDrive[]; on: boolean }

interface RigProps {
  ctx: SceneCtx;
  trophies: TrophyData[];
  perRow: number;
  uniforms: AuraUniforms;
  ctl: { current: Ctl };
  chargeOut: { current: number };
  controlled: boolean;
  onHover?: (i: number | null) => void;
  onSelect?: (i: number | null) => void;
  screenRef: { current: (i: number) => { x: number; y: number } | null };
  drive: { current: DriveState };
}

function CabinetRig({ ctx, trophies, perRow, uniforms, ctl, chargeOut, controlled, onHover, onSelect, screenRef, drive }: RigProps) {
  const { camera, size, gl, invalidate, pointer } = useThree();
  const { still, detail, tier } = ctx;
  const n = trophies.length;
  const layout = useMemo(() => trophyLayout(n, perRow), [n, perRow]);
  const groups = useRef<(Group | null)[]>([]);
  const st = useRef<{ lift: number; spin: number }[]>([]);
  if (st.current.length !== n) st.current = trophies.map((_, i) => st.current[i] ?? { lift: 0, spin: i * 0.7 });
  const spot = useRef<SpotLight>(null);
  const target = useMemo(() => new Object3D(), []);
  const act = useRef({ x: 0, y: 1, v: 0 });
  const clock = useRef(0);
  const camLook = useMemo(() => new Vector3(), []);
  const tmp = useMemo(() => ({ m: new Matrix4(), q: new Quaternion(), p: new Vector3(), s: new Vector3(1, 5.2, 1) }), []);
  useEffect(() => { if (spot.current) spot.current.target = target; }, [target]);

  // shared cabinet geometry / materials
  const parts = useMemo(() => {
    const shelfGeo = new BoxGeometry(layout.width, 0.07, 2.2);
    const shelfMat = new MeshStandardMaterial({
      color: new Color(palette.aura2), transparent: true, opacity: 0.16, metalness: 0.9, roughness: 0.08, envMapIntensity: 1.3, depthWrite: false,
    });
    const edgeGeo = new EdgesGeometry(shelfGeo);
    const edgeMat = new LineBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.95 });
    edgeMat.color.copy(uniforms.uAuraB.value).multiplyScalar(1.8);
    const backGeo = new PlaneGeometry(layout.width + 1.2, layout.height + 1.6);
    const backMat = new MeshStandardMaterial({ color: new Color(palette.void2), roughness: 0.9, metalness: 0.1, emissive: new Color(palette.aura1), emissiveIntensity: 0.05 });
    const frameGeo = new EdgesGeometry(new BoxGeometry(layout.width + 0.4, layout.height + 0.9, 2.4));
    const frameMat = new LineBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.7 });
    frameMat.color.copy(uniforms.uAuraA.value).multiplyScalar(2);
    const hitGeo = new CylinderGeometry(0.85, 0.85, 2.6, 10);
    const hitMat = new MeshStandardMaterial({ visible: false });
    // light shaft
    const beamGeo = new CylinderGeometry(0.05, 1.05, 1, 28, 1, true);
    const beamUniforms = { ...uniforms, uIntensity: { value: 0 } };
    const beamMat = new ShaderMaterial({
      uniforms: beamUniforms, vertexShader: shaders.lightCone.vert, fragmentShader: shaders.lightCone.frag,
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false,
    });
    const beam = new InstancedMesh(beamGeo, beamMat, 1);
    beam.frustumCulled = false; beam.renderOrder = 4;
    return { shelfGeo, shelfMat, edgeGeo, edgeMat, backGeo, backMat, frameGeo, frameMat, hitGeo, hitMat, beam, beamUniforms };
  }, [layout, uniforms]);
  useEffect(() => () => {
    const p = parts;
    [p.shelfGeo, p.shelfMat, p.edgeGeo, p.edgeMat, p.backGeo, p.backMat, p.frameGeo, p.frameMat, p.hitGeo, p.hitMat, p.beam.geometry, p.beam.material as ShaderMaterial].forEach((o) => (o as { dispose: () => void }).dispose());
    p.beam.dispose();
  }, [parts]);

  // camera fit
  const aspect = size.width / Math.max(1, size.height);
  const fit = useMemo(() => {
    const fov = 32;
    const half = Math.tan(MathUtils.degToRad(fov / 2));
    const hh = layout.height / 2 + 1.0;
    const hw = layout.width / 2 + 0.6;
    const d = Math.max(hh / half, hw / (half * aspect)) + 1.2;
    const cy = -(layout.rows - 1) * ROW_H * 0.5 + 0.95;
    return { fov, d, cy };
  }, [layout, aspect]);

  useEffect(() => { invalidate(); }, [fit, invalidate]);

  // screen projection for DOM info panels
  useEffect(() => {
    const v = new Vector3();
    screenRef.current = (i) => {
      const p = layout.positions[i];
      if (!p) return null;
      v.set(p.x, p.y + 1.0, p.z).project(camera);
      const r = gl.domElement.getBoundingClientRect();
      return { x: ((v.x + 1) / 2) * r.width, y: ((1 - v.y) / 2) * r.height };
    };
    return () => { screenRef.current = () => null; };
  }, [screenRef, layout, camera, gl]);

  const pointerIn = useRef({ x: 0, y: 0 });
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const c = ctl.current;
    if (!still) clock.current += dt;
    uniforms.uTime.value = clock.current;
    let busy = false;

    const dv = drive.current;
    const driven = dv.on && dv.arr.length === n;
    let active = c.hover >= 0 ? c.hover : c.sel;
    let spotV = -1; // driven: spotlight strength of the strongest trophy (-1 = use internal)
    let driveCharge = 0;
    if (driven) {
      let best = -1, bestV = -1, lo = Infinity;
      for (let i = 0; i < n; i++) {
        const d = dv.arr[i];
        if (d.spot > bestV + 1e-3) { bestV = d.spot; best = i; }
        lo = Math.min(lo, d.spot);
        if (d.charge > driveCharge) driveCharge = d.charge;
      }
      active = bestV - lo > 0.05 ? best : -1; // all idle -> light rests on the cabinet centre
      spotV = bestV;
    }
    for (let i = 0; i < n; i++) {
      const g = groups.current[i];
      if (!g) continue;
      const s = st.current[i];
      if (driven) {
        const d = dv.arr[i];
        s.lift = d.lift;
        s.spin = d.spin;
        const bobD = still ? 0 : Math.sin(clock.current * 1.3 + i) * 0.03;
        g.position.y = layout.positions[i].y + d.lift * 0.4 + bobD;
        g.rotation.y = d.spin;
        continue;
      }
      const tgt = i === c.hover || i === c.sel ? 1 : 0;
      s.lift = still ? tgt : s.lift + (tgt - s.lift) * (1 - Math.exp(-7 * dt));
      if (Math.abs(tgt - s.lift) > 0.002) busy = true;
      if (!still) s.spin += dt * (0.28 + 1.9 * s.lift);
      const bob = still ? 0 : Math.sin(clock.current * 1.3 + i) * 0.03;
      g.position.y = layout.positions[i].y + s.lift * 0.4 + bob;
      g.rotation.y = still ? 0.5 : s.spin;
    }

    const chg = Math.max(c.charge, driveCharge);
    uniforms.uCharge.value = chg;
    uniforms.uIntensity.value = c.intensity;
    chargeOut.current = chg;

    // spotlight + light shaft follow the active trophy
    const a = act.current;
    const tp = active >= 0 ? layout.positions[active] : null;
    const gx = tp ? tp.x : 0;
    const gy = tp ? tp.y : -(layout.rows - 1) * ROW_H * 0.5;
    a.x += (gx - a.x) * (1 - Math.exp(-6 * dt));
    a.y += (gy - a.y) * (1 - Math.exp(-6 * dt));
    const vt = spotV >= 0 ? Math.min(2, spotV) : tp ? 1 : 0;
    a.v += (vt - a.v) * (1 - Math.exp(-(driven ? 14 : 5) * dt));
    if (Math.abs(a.x - gx) > 0.002 || Math.abs(a.y - gy) > 0.002 || Math.abs(vt - a.v) > 0.002) busy = true;
    target.position.set(a.x, a.y + 0.9, 0);
    if (spot.current) {
      spot.current.position.set(a.x * 0.6, a.y + 6.5, 5.5);
      spot.current.intensity = 55 + 190 * a.v + 40 * Math.max(c.charge, driveCharge);
    }
    parts.beamUniforms.uIntensity.value = Math.min(1.4, a.v) * 0.9 * c.intensity;
    const bm = parts.beam;
    bm.setMatrixAt(0, tmp.m.compose(tmp.p.set(a.x, a.y + 2.6, 0), tmp.q, tmp.s));
    bm.instanceMatrix.needsUpdate = true;

    // camera: fit + gentle pointer parallax
    pointerIn.current.x += (pointer.x - pointerIn.current.x) * (1 - Math.exp(-3 * dt));
    pointerIn.current.y += (pointer.y - pointerIn.current.y) * (1 - Math.exp(-3 * dt));
    const par = still ? 0 : 1;
    const cam = camera as PerspectiveCamera;
    cam.fov = fit.fov;
    cam.position.set(pointerIn.current.x * 0.7 * par, fit.cy + pointerIn.current.y * 0.4 * par + 0.4, fit.d);
    cam.lookAt(camLook.set(0, fit.cy, 0));
    cam.updateProjectionMatrix();
    if (still && busy) invalidate();
  });

  // events (R3F raycast on invisible hit cylinders)
  const over = (i: number) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    ctl.current.hover = i;
    gl.domElement.style.cursor = 'pointer';
    onHover?.(i);
    invalidate();
  };
  const out = (i: number) => () => {
    if (ctl.current.hover !== i) return;
    ctl.current.hover = -1;
    gl.domElement.style.cursor = '';
    onHover?.(null);
    invalidate();
  };
  const click = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const next = ctl.current.sel === i ? null : i;
    if (!controlled) ctl.current.sel = next ?? -1;
    onSelect?.(next);
    invalidate();
  };

  const empty = n === 0;
  const tint = useMemo(() => new Color(palette.aura3), []);
  return (
    <>
      <color attach="background" args={[palette.void]} />
      <ambientLight intensity={0.22} color={tint} />
      <spotLight ref={spot} angle={0.5} penumbra={1} decay={2} distance={0} color="white" />
      <primitive object={target} />
      <TrophyEnvironment resolution={detail.envRes} />
      <mesh geometry={parts.backGeo} material={parts.backMat} position={[0, -(layout.rows - 1) * ROW_H * 0.5 + 0.9, -1.1]} />
      <lineSegments geometry={parts.frameGeo} material={parts.frameMat} position={[0, -(layout.rows - 1) * ROW_H * 0.5 + 0.9, 0]} />
      {layout.shelfY.map((y, r) => (
        <group key={r} position={[0, y + PLINTH_H * 0 - 0.04, 0]}>
          <mesh geometry={parts.shelfGeo} material={parts.shelfMat} renderOrder={1} />
          <lineSegments geometry={parts.edgeGeo} material={parts.edgeMat} />
        </group>
      ))}
      {empty && [-1, 0, 1].map((k) => (
        <Pedestal key={k} uniforms={uniforms} radius={0.7} height={PLINTH_H} glow={0.35} radial={detail.radial} position={[k * SPACING, 0, 0]} />
      ))}
      {trophies.map((t, i) => {
        const p = layout.positions[i];
        return (
          <group key={t.id} position={[p.x, 0, p.z]}>
            <Pedestal uniforms={uniforms} radius={0.78} height={PLINTH_H} glow={0.7} radial={detail.radial} position={[0, p.y - PLINTH_H, 0]} />
            <group ref={(el) => { groups.current[i] = el; }} position={[0, p.y, 0]}>
              <Trophy type={t.type} radial={detail.radial} clearcoat={detail.clearcoat} scale={t.type === 'cup' ? 1.05 : 0.95} />
            </group>
            <mesh geometry={parts.hitGeo} material={parts.hitMat} position={[0, p.y + TROPHY_HEIGHT[t.type] / 2, 0]} onPointerOver={over(i)} onPointerOut={out(i)} onClick={click(i)} />
          </group>
        );
      })}
      <primitive object={parts.beam} />
      <Motes uniforms={uniforms} count={Math.round(detail.motes * 0.5)} box={[layout.width + 2, layout.height + 1, 3]} size={12} position={[0, -(layout.rows - 1) * ROW_H - 0.5, -0.5]} />
      {tier !== 'low' && <AuraPostFX mood="trophy" charge={chargeOut} />}
    </>
  );
}

export const TrophyScene = forwardRef<TrophyHandle, TrophySceneProps>(function TrophyScene(
  { trophies, selectedIndex, onHover, onSelect, perRow, className = '', paused, mobile, eventSource, onReady },
  ref,
) {
  const uniforms = useMemo(() => createAuraUniforms(palette.legend), []);
  const ctl = useRef<Ctl>({ charge: 0, intensity: 1, hover: -1, sel: -1 });
  const chargeOut = useRef(0);
  const screenRef = useRef<(i: number) => { x: number; y: number } | null>(() => null);
  const inv = useRef<() => void>(() => undefined);
  const drive = useRef<DriveState>({ arr: [], on: false });
  if (drive.current.arr.length !== trophies.length) {
    const old = drive.current.arr;
    drive.current.arr = trophies.map((_, i) => old[i] ?? { lift: 0, spin: i * 0.7, spot: fxTrophy.spotIdle, charge: 0 });
  }
  const controlled = selectedIndex !== undefined;
  useEffect(() => { if (controlled) { ctl.current.sel = selectedIndex ?? -1; inv.current(); } }, [controlled, selectedIndex]);

  const controls = useMemo<TrophyControls>(
    () => new Proxy({} as TrophyControls, {
      get: (_t, k: string) => (k === 'uniforms' ? uniforms : (ctl.current as unknown as Record<string, unknown>)[k]),
      set: (_t, k: string, v) => { (ctl.current as unknown as Record<string, unknown>)[k] = v; inv.current(); return true; },
    }),
    [uniforms],
  );
  useImperativeHandle(ref, () => ({
    select: (i) => { ctl.current.sel = i ?? -1; inv.current(); },
    hover: (i) => { ctl.current.hover = i ?? -1; inv.current(); },
    getScreenPos: (i) => screenRef.current(i),
    setCharge: (v) => { ctl.current.charge = MathUtils.clamp(v, 0, 1); inv.current(); },
    setIntensity: (v) => { ctl.current.intensity = Math.max(0, v); inv.current(); },
    getControls: () => controls,
    getTrophies: () => { drive.current.on = true; inv.current(); return drive.current.arr; },
    invalidate: () => inv.current(),
  }), [controls]);

  return (
    <SceneCanvas
      name="trophy-cabinet"
      className={className}
      fallback={<TrophyFallback trophies={trophies} className="absolute inset-0" />}
      camera={{ position: [0, 1, 12], fov: 32, far: 80 }}
      paused={paused}
      mobile={mobile}
      eventSource={eventSource}
      lowGlow="radial-gradient(ellipse at 50% 30%, color-mix(in srgb, var(--legend) 22%, transparent) 0%, transparent 60%)"
      onCreated={({ invalidate }) => { inv.current = invalidate; }}
      onReady={onReady}
    >
      {(ctx) => (
        <CabinetRig
          ctx={ctx}
          trophies={trophies}
          perRow={perRow ?? (ctx.mobile ? 2 : 4)}
          uniforms={uniforms}
          ctl={ctl}
          chargeOut={chargeOut}
          controlled={controlled}
          onHover={onHover}
          onSelect={onSelect}
          screenRef={screenRef}
          drive={drive}
        />
      )}
    </SceneCanvas>
  );
});

export default TrophyScene;
