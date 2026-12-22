/**
 * PortalScene — the Join CTA portal (§4.10). Lazy-load this module; it pulls in three.js.
 *
 *   const ref = useRef<PortalHandle>(null);
 *   <div className="relative aspect-square"><PortalScene ref={ref} className="absolute inset-0" /></div>
 *   // on hover (the DOM button owns hover):  ref.current.setSpeed(2.2); ref.current.setCharge(1)  (tween with gsap, see getControls)
 *
 * PortalHandle
 *   setSpeed(mult)    rotation + particle-flow multiplier (1 = idle). Damped on the GPU side, safe to tween every frame.
 *   setCharge(v)      0..1 -> uCharge: brighter rings, bloom 1.2 -> 1.8, accent tint, thicker lines.
 *   setIntensity(v)   base uIntensity (Ignite).
 *   surge()           one-shot shockwave ring + particle push (0.9s) and a charge spike; calls onSurge.
 *   getControls()     LIVE mutable { speed, charge, intensity, surge, uniforms } — gsap.to(ctl, { speed: 2.2, charge: 1 }) works.
 * Props: hoverBoost (default false) = built-in pointer hover raises speed x2 and charge to 1 (use when there is no DOM hover driver),
 *   onSurge, className, paused, mobile, onReady.
 * Quality: rings 6/5/4, particles 1600/900/380, DPR cap 2/1.5/1, PostFX (bloom 'portal') HIGH/MEDIUM only; LOW shows a CSS glow.
 * Transparent canvas: sits on the page background. frameloop 'demand' off-screen / reduced motion (static frame).
 * No WebGL -> <PortalFallback/> (CSS rings). Exports: PortalScene (default + named), PortalFallback.
 */
import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MathUtils, PerspectiveCamera } from 'three';
import { PortalFallback } from '../fallbacks';
import { AuraPostFX } from '../effects/AuraPostFX';
import { Portal, createPortalUniforms } from '../objects/Portal';
import type { PortalUniforms } from '../objects/Portal';
import { SceneCanvas } from '../utils/SceneCanvas';
import type { SceneCtx } from '../utils/SceneCanvas';

export { PortalFallback };

export interface PortalControls { speed: number; charge: number; intensity: number; surge: number; readonly uniforms: PortalUniforms }
export interface PortalHandle {
  setSpeed: (mult: number) => void;
  setCharge: (v: number) => void;
  setIntensity: (v: number) => void;
  surge: () => void;
  getControls: () => PortalControls;
}
export interface PortalSceneProps {
  hoverBoost?: boolean;
  onSurge?: () => void;
  className?: string;
  paused?: boolean;
  mobile?: boolean;
  onReady?: () => void;
}

// the transparent canvas carries bloom haze: feather it so the square canvas edge never shows
const EDGE_MASK = 'radial-gradient(circle closest-side, #000 84%, transparent 100%)';

interface Ctl { speed: number; charge: number; intensity: number; surge: number; hover: boolean }

function PortalRig({ ctx, uniforms, ctl, chargeOut }: { ctx: SceneCtx; uniforms: PortalUniforms; ctl: { current: Ctl }; chargeOut: { current: number } }) {
  const { camera, size, invalidate, pointer } = useThree();
  const { still, detail, tier } = ctx;
  const speed = useRef(1);
  const hov = useRef(0);
  const clock = useRef(1);
  const tilt = useRef({ x: 0, y: 0 });
  const group = useRef<import('three').Group>(null);
  const aspect = size.width / Math.max(1, size.height);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const c = ctl.current;
    if (!still) clock.current += dt;
    hov.current += ((c.hover ? 1 : 0) - hov.current) * (1 - Math.exp(-5 * dt));
    const wantSpeed = c.speed * (1 + hov.current);
    speed.current += (wantSpeed - speed.current) * (1 - Math.exp(-6 * dt));
    if (c.surge >= 0 && c.surge <= 1) c.surge = c.surge + dt / 0.9 > 1 ? -1 : c.surge + dt / 0.9;
    const sg = c.surge >= 0 ? c.surge : 0;
    const charge = Math.min(1, Math.max(c.charge, hov.current) + (c.surge >= 0 ? (1 - c.surge) * 0.6 : 0));
    uniforms.uTime.value = clock.current;
    if (!still) {
      uniforms.uSpin.value += dt * speed.current * 0.5;
      uniforms.uFlow.value += dt * speed.current;
    }
    uniforms.uSurge.value = sg;
    uniforms.uCharge.value = charge;
    uniforms.uIntensity.value = c.intensity * (1 + 0.5 * charge);
    chargeOut.current = charge;

    // gentle pointer parallax tilt
    const g = group.current;
    if (g) {
      tilt.current.x += ((still ? 0 : pointer.x) - tilt.current.x) * (1 - Math.exp(-3 * dt));
      tilt.current.y += ((still ? 0 : pointer.y) - tilt.current.y) * (1 - Math.exp(-3 * dt));
      g.rotation.y = tilt.current.x * 0.22;
      g.rotation.x = -tilt.current.y * 0.22;
    }
    const cam = camera as PerspectiveCamera;
    const half = Math.tan(MathUtils.degToRad(cam.fov / 2));
    cam.position.z = Math.max(1 / half, 1 / (half * aspect)) * 1.15;
    cam.updateProjectionMatrix();
    if (still && (c.surge >= 0 || Math.abs(speed.current - wantSpeed) > 0.01)) invalidate();
  });

  return (
    <>
      <group ref={group}>
        <Portal uniforms={uniforms} rings={detail.portalRings} particles={detail.portalParticles} particleSize={ctx.mobile ? 6.5 : 5.5} />
      </group>
      {tier !== 'low' && <AuraPostFX mood="portal" charge={chargeOut} />}
    </>
  );
}

export const PortalScene = forwardRef<PortalHandle, PortalSceneProps>(function PortalScene(
  { hoverBoost = false, onSurge, className = '', paused, mobile, onReady },
  ref,
) {
  const uniforms = useMemo(() => createPortalUniforms(), []);
  const ctl = useRef<Ctl>({ speed: 1, charge: 0, intensity: 1, surge: -1, hover: false });
  const chargeOut = useRef(0);
  const inv = useRef<() => void>(() => undefined);

  const controls = useMemo<PortalControls>(
    () => new Proxy({} as PortalControls, {
      get: (_t, k: string) => (k === 'uniforms' ? uniforms : (ctl.current as unknown as Record<string, unknown>)[k]),
      set: (_t, k: string, v) => { (ctl.current as unknown as Record<string, unknown>)[k] = v; inv.current(); return true; },
    }),
    [uniforms],
  );
  useImperativeHandle(ref, () => ({
    setSpeed: (m) => { ctl.current.speed = Math.max(0, m); inv.current(); },
    setCharge: (v) => { ctl.current.charge = MathUtils.clamp(v, 0, 1); inv.current(); },
    setIntensity: (v) => { ctl.current.intensity = Math.max(0, v); inv.current(); },
    surge: () => { ctl.current.surge = 0; onSurge?.(); inv.current(); },
    getControls: () => controls,
  }), [controls, onSurge]);

  return (
    <SceneCanvas
      name="portal"
      className={className}
      fallback={<PortalFallback className="absolute inset-0 m-auto h-full max-h-full w-auto" />}
      camera={{ position: [0, 0, 4.2], fov: 30, near: 0.1, far: 30 }}
      paused={paused}
      mobile={mobile}
      onReady={onReady}
      wrapStyle={{ maskImage: EDGE_MASK, WebkitMaskImage: EDGE_MASK }}
      lowGlow="radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--aura-1) 35%, transparent) 0%, color-mix(in srgb, var(--aura-2) 15%, transparent) 40%, transparent 65%)"
      wrapProps={hoverBoost ? {
        onPointerEnter: (e) => { if (e.pointerType !== 'touch') { ctl.current.hover = true; inv.current(); } },
        onPointerLeave: () => { ctl.current.hover = false; inv.current(); },
      } : undefined}
      onCreated={({ invalidate }) => { inv.current = invalidate; }}
    >
      {(ctx) => <PortalRig ctx={ctx} uniforms={uniforms} ctl={ctl} chargeOut={chargeOut} />}
    </SceneCanvas>
  );
});

export default PortalScene;
