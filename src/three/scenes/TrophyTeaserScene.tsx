/**
 * TrophyTeaserScene — one trophy rotating on a glowing pedestal with god rays behind it (§4.8).
 *
 *   <TrophyTeaserScene type="cup" className="absolute inset-0" />
 *
 * Props: type 'cup' | 'medal' | 'star' (default cup), spinSpeed (rad/s, default 0.55), className, paused, mobile, onReady.
 *   Handle (optional ref): setCharge(v) / setIntensity(v) / getControls() -> live { charge, intensity, uniforms }.
 * Look: gold physical material + procedural env, aura-coloured rays (3/6/9 by tier), dust motes, PostFX mood 'trophy'.
 * Mobile: camera pulled back, pedestal smaller. LOW: no PostFX (CSS glow), 3 rays, 24-segment lathe.
 * Reduced motion: static pose. frameloop 'demand' off-screen. No WebGL -> <TrophyTeaserFallback/>.
 * Exports: TrophyTeaserScene (default + named), TrophyTeaserFallback.
 */
import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Group, MathUtils, PerspectiveCamera } from 'three';
import { palette } from '@/motion/palette';
import type { TrophyType } from '@/types/trophy';
import { TrophyTeaserFallback } from '../fallbacks';
import { createAuraUniforms } from '../uniforms';
import type { AuraUniforms } from '../uniforms';
import { AuraPostFX } from '../effects/AuraPostFX';
import { GodRays } from '../objects/GodRays';
import { Motes } from '../objects/Motes';
import { Pedestal } from '../objects/Pedestal';
import { Trophy } from '../objects/Trophy';
import { TrophyEnvironment } from '../objects/TrophyEnv';
import { SceneCanvas } from '../utils/SceneCanvas';
import type { SceneCtx } from '../utils/SceneCanvas';

export { TrophyTeaserFallback };

export interface TrophyTeaserHandle {
  setCharge: (v: number) => void;
  setIntensity: (v: number) => void;
  getControls: () => { charge: number; intensity: number; readonly uniforms: AuraUniforms };
}
export interface TrophyTeaserSceneProps {
  type?: TrophyType;
  spinSpeed?: number;
  className?: string;
  paused?: boolean;
  mobile?: boolean;
  onReady?: () => void;
}
interface Ctl { charge: number; intensity: number }

function TeaserRig({ ctx, type, spinSpeed, uniforms, ctl, chargeOut }: { ctx: SceneCtx; type: TrophyType; spinSpeed: number; uniforms: AuraUniforms; ctl: { current: Ctl }; chargeOut: { current: number } }) {
  const { camera, size, pointer, invalidate } = useThree();
  const { still, detail, tier, mobile } = ctx;
  const trophy = useRef<Group>(null);
  const clock = useRef(0);
  const par = useRef({ x: 0, y: 0 });
  const aspect = size.width / Math.max(1, size.height);
  const base = useMemo(() => {
    const half = Math.tan(MathUtils.degToRad(34 / 2));
    return Math.max(2.4 / half, 2.3 / (half * aspect)) + (mobile ? 0.6 : 0);
  }, [aspect, mobile]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const c = ctl.current;
    if (!still) clock.current += dt;
    uniforms.uTime.value = clock.current;
    uniforms.uCharge.value = c.charge;
    uniforms.uIntensity.value = c.intensity;
    chargeOut.current = c.charge;
    if (trophy.current) {
      trophy.current.rotation.y = still ? 0.6 : clock.current * spinSpeed;
      trophy.current.position.y = still ? 0 : Math.sin(clock.current * 1.2) * 0.03;
    }
    par.current.x += ((still ? 0 : pointer.x) - par.current.x) * (1 - Math.exp(-3 * dt));
    par.current.y += ((still ? 0 : pointer.y) - par.current.y) * (1 - Math.exp(-3 * dt));
    const cam = camera as PerspectiveCamera;
    cam.fov = 34;
    cam.position.set(par.current.x * 0.6, 0.9 + par.current.y * 0.3, base);
    cam.lookAt(0, 0.55, 0);
    cam.updateProjectionMatrix();
    if (still && (Math.abs(par.current.x) > 0.001)) invalidate();
  });

  return (
    <>
      <ambientLight intensity={0.2} />
      <pointLight position={[2.5, 3, 3]} intensity={30} color={palette.aura2} />
      <pointLight position={[-3, 2, 2]} intensity={24} color={palette.aura1} />
      <TrophyEnvironment resolution={detail.envRes} />
      <GodRays uniforms={uniforms} count={detail.rays} position={[0, -0.2, -1.6]} length={5.2} alpha={0.55} />
      <Pedestal uniforms={uniforms} radius={mobile ? 0.9 : 1.05} height={0.55} radial={detail.radial} position={[0, -1.1, 0]}>
        <Trophy ref={trophy} type={type} radial={detail.radial} clearcoat={detail.clearcoat} scale={type === 'cup' ? 1.0 : 0.9} />
      </Pedestal>
      <Motes uniforms={uniforms} count={Math.round(detail.motes * 0.6)} box={[6, 5, 4]} size={12} position={[0, -1.4, -0.5]} />
      {tier !== 'low' && <AuraPostFX mood="trophy" charge={chargeOut} />}
    </>
  );
}

export const TrophyTeaserScene = forwardRef<TrophyTeaserHandle, TrophyTeaserSceneProps>(function TrophyTeaserScene(
  { type = 'cup', spinSpeed = 0.55, className = '', paused, mobile, onReady },
  ref,
) {
  const uniforms = useMemo(() => createAuraUniforms(palette.legend), []);
  const ctl = useRef<Ctl>({ charge: 0, intensity: 1 });
  const chargeOut = useRef(0);
  const inv = useRef<() => void>(() => undefined);
  const controls = useMemo(() => new Proxy({} as { charge: number; intensity: number; readonly uniforms: AuraUniforms }, {
    get: (_t, k: string) => (k === 'uniforms' ? uniforms : (ctl.current as unknown as Record<string, unknown>)[k]),
    set: (_t, k: string, v) => { (ctl.current as unknown as Record<string, unknown>)[k] = v; inv.current(); return true; },
  }), [uniforms]);
  useImperativeHandle(ref, () => ({
    setCharge: (v) => { ctl.current.charge = MathUtils.clamp(v, 0, 1); inv.current(); },
    setIntensity: (v) => { ctl.current.intensity = Math.max(0, v); inv.current(); },
    getControls: () => controls,
  }), [controls]);

  return (
    <SceneCanvas
      name="trophy-teaser"
      className={className}
      fallback={<TrophyTeaserFallback type={type} className="absolute inset-0" />}
      camera={{ position: [0, 0.9, 7], fov: 34, far: 60 }}
      paused={paused}
      mobile={mobile}
      onReady={onReady}
      lowGlow="radial-gradient(ellipse at 50% 45%, color-mix(in srgb, var(--legend) 28%, transparent) 0%, transparent 60%)"
      onCreated={({ invalidate }) => { inv.current = invalidate; }}
    >
      {(ctx) => <TeaserRig ctx={ctx} type={type} spinSpeed={spinSpeed} uniforms={uniforms} ctl={ctl} chargeOut={chargeOut} />}
    </SceneCanvas>
  );
});

export default TrophyTeaserScene;
