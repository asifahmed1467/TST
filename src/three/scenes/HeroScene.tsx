/**
 * HeroScene — "The Aura Core" (§4.2). Lazy-load this module; it pulls in three.js.
 *
 * PUBLIC API (for animation-engineer / Hero overlay)
 * --------------------------------------------------
 *   const ref = useRef<HeroSceneHandle>(null);
 *   <HeroScene ref={ref} className="absolute inset-0" onShockwave={(p) => flash()} />
 *
 *   HeroSceneHandle:
 *     setCharge(v: number)          0..1 external charge (GSAP can tween via getControls().charge too).
 *                                   Effective charge = max(external, hover). Drives uCharge, bloom 1.2->1.8,
 *                                   particle speed x2.5, ring speed, displacement.
 *     setIntensity(v: number)       base uIntensity 0..1 (Ignite: tween 0 -> 1). Charged scales it up to ~1.6x.
 *     setScrollProgress(p: number)  0..1 scroll-out: camera dolly 6 -> 1.8, sphere scale up, fade into bg.
 *     shockwave()                   programmatic Surge (same as clicking the sphere).
 *     getControls(): HeroControls   LIVE mutable object { charge, intensity, scroll } — tween its props
 *                                   directly with gsap (gsap.to(ctl, { charge: 1 })); scene calls invalidate itself
 *                                   whenever it is rendering. Also exposes `uniforms` (AuraUniforms) for raw access.
 *
 *   Props: onShockwave(info), onChargeChange?(c) (hover charge crossing 0.5), onReady(),
 *          eventSource (element that receives pointer events if an HTML overlay covers the canvas),
 *          paused (force idle), className.
 *
 *   Behaviour: canvas is aria-hidden; pointer parallax lerp 0.05; click/tap sphere = shockwave;
 *   frameloop 'demand' when off-screen / tab hidden / reduced-motion; DPR cap 2/1.5/1 by tier;
 *   no WebGL (or context error) -> <HeroFallback />. LOW tier adds a CSS glow instead of bloom.
 *   Exports: HeroScene (default + named), HeroFallback, types HeroSceneHandle / HeroControls / ShockwaveInfo.
 */
import {
  Component,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ErrorInfo, ReactNode, RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { AdditiveBlending, Color, Group, MathUtils, Mesh, MeshBasicMaterial, RingGeometry, Vector2, Vector3 } from 'three';
import { useAppStore, useEffectiveQuality } from '@/store/useAppStore';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { HeroFallback } from '../fallbacks';
import { createAuraUniforms } from '../uniforms';
import type { AuraUniforms } from '../uniforms';
import { AuraSphere } from '../objects/AuraSphere';
import { OrbitRings } from '../objects/OrbitRings';
import { ParticleField } from '../objects/ParticleField';
import { LightStreaks } from '../objects/LightStreaks';
import { AuraPostFX } from '../effects/AuraPostFX';
import { useFpsMeter } from '../utils/fpsMeter';
import { AdaptiveQuality, dprCap } from '../utils/perf';
import { useMobile, useSceneActive } from '../utils/sceneSupport';

export { HeroFallback };

export interface HeroControls {
  charge: number;
  intensity: number;
  scroll: number;
  readonly uniforms: AuraUniforms;
}
export interface ShockwaveInfo { point: { x: number; y: number; z: number } | null }
export interface HeroSceneHandle {
  setCharge: (v: number) => void;
  setIntensity: (v: number) => void;
  setScrollProgress: (p: number) => void;
  shockwave: () => void;
  getControls: () => HeroControls;
}
export interface HeroSceneProps {
  className?: string;
  onShockwave?: (info: ShockwaveInfo) => void;
  onChargeChange?: (hovered: boolean) => void;
  onReady?: () => void;
  eventSource?: HTMLElement | RefObject<HTMLElement>;
  paused?: boolean;
}

const CAM_Z0 = 6;
const CAM_Z1 = 1.8;
const SHOCK_DUR = 0.9;

interface Ctl { charge: number; intensity: number; scroll: number; shock: number; hover: boolean; gyro: { x: number; y: number } | null }

/** Stateless WebGL probe (avoids mounting a Canvas that will throw). */
function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

class SceneBoundary extends Component<{ fallback: ReactNode; onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(_e: Error, _i: ErrorInfo) { this.props.onError(); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function Shockwave({ ctl, uniforms, still }: { ctl: { current: Ctl }; uniforms: AuraUniforms; still: boolean }) {
  const mesh = useRef<Mesh>(null);
  const geo = useMemo(() => new RingGeometry(0.97, 1, 96), []);
  const mat = useMemo(
    () => new MeshBasicMaterial({ transparent: true, opacity: 0, toneMapped: false, depthWrite: false, blending: AdditiveBlending }),
    [],
  );
  const tmp = useMemo(() => new Color(), []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  const invalidate = useThree((s) => s.invalidate);

  useFrame((state, dt) => {
    const m = mesh.current;
    if (!m) return;
    if (ctl.current.shock < 0) { m.visible = false; return; }
    ctl.current.shock += dt / SHOCK_DUR;
    const t = Math.min(ctl.current.shock, 1);
    const e = t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); // ease.surge (expo.out)
    m.visible = true;
    m.scale.setScalar(0.4 + e * 4.4); // ring scale 0 -> ~4
    m.quaternion.copy(state.camera.quaternion); // always face camera
    mat.opacity = (1 - t) * (still ? 0.6 : 1);
    mat.color.copy(tmp.copy(uniforms.uAuraB.value).lerp(uniforms.uAuraA.value, t).multiplyScalar(2.2));
    if (t >= 1) ctl.current.shock = -1;
    if (still) invalidate();
  });
  return <mesh ref={mesh} geometry={geo} material={mat} visible={false} renderOrder={3} />;
}

interface RigProps {
  ctl: { current: Ctl };
  uniforms: AuraUniforms;
  chargeOut: { current: number };
  burst: { value: number };
  still: boolean;
  onShockwave?: (info: ShockwaveInfo) => void;
  onChargeChange?: (hovered: boolean) => void;
}

function HeroRig({ ctl, uniforms, chargeOut, burst, still, onShockwave, onChargeChange }: RigProps) {
  useFpsMeter('hero');
  const { camera, invalidate, pointer, size } = useThree();
  const group = useRef<Group>(null);
  const hoverCharge = useRef(0);
  const clock = useRef(2.0);
  const look = useMemo(() => new Vector3(), []);
  const target = useMemo(() => new Vector2(), []);

  const triggerShock = useCallback(
    (point: ShockwaveInfo['point']) => {
      ctl.current.shock = 0;
      burst.value = 1;
      onShockwave?.({ point });
      invalidate();
    },
    [ctl, burst, onShockwave, invalidate],
  );

  // expose programmatic shockwave through ctl (HeroScene wires it)
  useEffect(() => {
    (ctl.current as Ctl & { fire?: () => void }).fire = () => triggerShock(null);
  }, [ctl, triggerShock]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const c = ctl.current;
    if (!still) clock.current += dt;
    uniforms.uTime.value = clock.current;

    // charge: external (GSAP) vs hover, smoothed
    hoverCharge.current = MathUtils.damp(hoverCharge.current, c.hover ? 1 : 0, 4, dt);
    const charge = Math.max(c.charge, hoverCharge.current);
    uniforms.uCharge.value = charge;
    chargeOut.current = charge;

    // scroll-out: fade into next section
    const fade = 1 - MathUtils.smoothstep(c.scroll, 0.35, 1);
    uniforms.uIntensity.value = c.intensity * (1 + 0.6 * charge) * fade;

    // pointer parallax (lerp 0.05) — pointer or gyro
    const g = c.gyro;
    const tx = g ? g.x : pointer.x;
    const ty = g ? g.y : pointer.y;
    uniforms.uPointer.value.lerp(target.set(tx, ty), 0.05);
    const z = MathUtils.lerp(CAM_Z0, CAM_Z1, MathUtils.smootherstep(c.scroll, 0, 1));
    camera.position.x += (uniforms.uPointer.value.x * 0.6 - camera.position.x) * 0.05;
    camera.position.y += (uniforms.uPointer.value.y * 0.4 - camera.position.y) * 0.05;
    camera.position.z += (z - camera.position.z) * 0.12;
    camera.lookAt(look.set(0, 0, 0));

    if (group.current) {
      // Portrait/mobile: the copy sits in the bottom half, so the core shrinks and rides high (spec §10).
      const aspect = size.width / Math.max(1, size.height);
      const portrait = MathUtils.clamp((1.05 - aspect) / 0.45, 0, 1); // 0 desktop .. 1 phone
      const base = MathUtils.lerp(1, MathUtils.clamp(aspect * 1.15, 0.45, 0.62), portrait);
      const rise = portrait * 1.05 * (1 - MathUtils.smoothstep(c.scroll, 0, 0.8));
      const s = base * (1 + c.scroll * 1.2);
      group.current.scale.setScalar(s);
      // Charge tremble: 1-2px-ish noise jitter
      const j = 0.012 * charge;
      group.current.position.set(Math.sin(clock.current * 47) * j, rise + Math.cos(clock.current * 53) * j, 0);
    }
    burst.value = Math.max(0, burst.value - dt / 0.9);

    if (still) {
      const moving =
        Math.abs(charge - (c.hover ? 1 : 0)) > 0.002 || burst.value > 0 || c.shock >= 0 ||
        Math.abs(camera.position.z - z) > 0.002 ||
        Math.abs(uniforms.uPointer.value.x - tx) > 0.002;
      if (moving) invalidate();
    }
  });

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    triggerShock({ x: e.point.x, y: e.point.y, z: e.point.z });
  };
  const onHover = (h: boolean) => {
    ctl.current.hover = h;
    document.body.style.cursor = h ? 'pointer' : '';
    onChargeChange?.(h);
    invalidate();
  };

  return (
    <>
      <LightStreaks uniforms={uniforms} still={still} />
      <ParticleField uniforms={uniforms} still={still} burst={burst} />
      <group ref={group}>
        <AuraSphere uniforms={uniforms} still={still} onHoverChange={onHover} onSphereClick={onClick} />
        <OrbitRings uniforms={uniforms} still={still} />
      </group>
      <Shockwave ctl={ctl} uniforms={uniforms} still={still} />
      <AuraPostFX mood="hero" charge={chargeOut} />
    </>
  );
}

export const HeroScene = forwardRef<HeroSceneHandle, HeroSceneProps>(function HeroScene(
  { className = '', onShockwave, onChargeChange, onReady, eventSource, paused = false },
  ref,
) {
  const tier = useEffectiveQuality();
  const setWebglOk = useAppStore((s) => s.setWebglOk);
  const reduced = useReducedMotion();
  const [supported, setSupported] = useState<boolean>(() => typeof document === 'undefined' || webglAvailable());
  const wrap = useRef<HTMLDivElement>(null);
  const mobile = useMobile();
  const active = useSceneActive(wrap, paused, supported);

  const uniforms = useMemo(() => createAuraUniforms(), []);
  const ctl = useRef<Ctl>({ charge: 0, intensity: 1, scroll: 0, shock: -1, hover: false, gyro: null });
  const chargeOut = useRef(0);
  const burst = useMemo(() => ({ value: 0 }), []);
  const invalidateRef = useRef<(() => void) | null>(null);

  const controls = useMemo<HeroControls>(
    () =>
      new Proxy({} as HeroControls, {
        get: (_t, k: string) => (k === 'uniforms' ? uniforms : (ctl.current as unknown as Record<string, unknown>)[k]),
        set: (_t, k: string, v) => {
          (ctl.current as unknown as Record<string, unknown>)[k] = v;
          invalidateRef.current?.();
          return true;
        },
      }),
    [uniforms],
  );

  useImperativeHandle(
    ref,
    () => ({
      setCharge: (v) => { ctl.current.charge = MathUtils.clamp(v, 0, 1); invalidateRef.current?.(); },
      setIntensity: (v) => { ctl.current.intensity = Math.max(0, v); invalidateRef.current?.(); },
      setScrollProgress: (p) => { ctl.current.scroll = MathUtils.clamp(p, 0, 1); invalidateRef.current?.(); },
      shockwave: () => (ctl.current as Ctl & { fire?: () => void }).fire?.(),
      getControls: () => controls,
    }),
    [controls],
  );

  useEffect(() => {
    if (!supported) setWebglOk(false);
  }, [supported, setWebglOk]);

  // Gyro parallax on mobile (only where no permission prompt is required)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia('(pointer: coarse)').matches) return;
    const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    if (!DOE || typeof DOE.requestPermission === 'function') return; // iOS: needs gesture, falls back to touch
    const on = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      ctl.current.gyro = { x: MathUtils.clamp(e.gamma / 30, -1, 1), y: MathUtils.clamp((e.beta - 45) / -30, -1, 1) };
      invalidateRef.current?.();
    };
    window.addEventListener('deviceorientation', on);
    return () => window.removeEventListener('deviceorientation', on);
  }, []);

  const still = reduced;
  const frameloop = active && !still ? 'always' : 'demand';

  if (!supported) return <HeroFallback className={className} />;

  const source = eventSource && 'current' in eventSource ? eventSource.current ?? undefined : eventSource;

  return (
    <div ref={wrap} aria-hidden="true" className={className} style={{ position: 'absolute', inset: 0 }}>
      {tier === 'low' && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--aura-1) 40%, transparent) 0%, color-mix(in srgb, var(--aura-2) 18%, transparent) 28%, transparent 55%)',
          }}
        />
      )}
      <SceneBoundary fallback={<HeroFallback className="absolute inset-0" />} onError={() => { setSupported(false); }}>
        <Canvas
          frameloop={frameloop}
          dpr={[1, dprCap(tier, mobile)]}
          camera={{ position: [0, 0, CAM_Z0], fov: 45, near: 0.1, far: 60 }}
          gl={{ antialias: tier === 'high' && !mobile, alpha: true, powerPreference: 'high-performance', stencil: false }}
          eventSource={source}
          eventPrefix="client"
          style={{ position: 'absolute', inset: 0 }}
          onCreated={({ invalidate }) => { invalidateRef.current = invalidate; invalidate(); onReady?.(); }}
        >
          <AdaptiveQuality />
          <HeroRig
            ctl={ctl}
            uniforms={uniforms}
            chargeOut={chargeOut}
            burst={burst}
            still={still}
            onShockwave={onShockwave}
            onChargeChange={onChargeChange}
          />
        </Canvas>
      </SceneBoundary>
    </div>
  );
});

export default HeroScene;
