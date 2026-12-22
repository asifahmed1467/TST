/**
 * TacticsTeaserScene — small non-interactive tilted pitch with the 11 formation dots pulsing (§4.7).
 *
 *   <TacticsTeaserScene formation={formation} className="absolute inset-0" />
 *
 * Props: formation { slots } (required; pass the club default formation), className, paused, mobile, onReady.
 * Behaviour: slow camera orbit (+-0.7 rad over ~50s; static under reduced motion), 3s pulsing dots (§17.6 Breathe),
 *   stadium cones + motes on MEDIUM/HIGH, PostFX mood 'tactics'. LOW: no cones/motes/bloom (CSS glow), mobile = tighter, flatter framing.
 *   frameloop 'demand' off-screen. No WebGL -> <TacticsTeaserFallback/> (tilted SVG pitch, CSS pulse).
 * Exports: TacticsTeaserScene (default + named), TacticsTeaserFallback.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Color, PerspectiveCamera } from 'three';
import { palette } from '@/motion/palette';
import type { Formation } from '@/types/formation';
import { TacticsTeaserFallback } from '../fallbacks';
import { createAuraUniforms } from '../uniforms';
import { AuraPostFX } from '../effects/AuraPostFX';
import { Motes } from '../objects/Motes';
import { Pitch, StadiumLights, slotToWorld } from '../objects/Pitch';
import { PlayerTokens, createToken } from '../objects/PlayerToken';
import type { TokenVisual } from '../objects/PlayerToken';
import { SceneCanvas } from '../utils/SceneCanvas';
import type { SceneCtx } from '../utils/SceneCanvas';
import { newPose, orbitPose } from '../utils/pitchCamera';

export { TacticsTeaserFallback };

export interface TacticsTeaserSceneProps {
  formation: Pick<Formation, 'slots'>;
  className?: string;
  paused?: boolean;
  mobile?: boolean;
  onReady?: () => void;
}

function TeaserRig({ ctx, formation }: { ctx: SceneCtx; formation: Pick<Formation, 'slots'> }) {
  const { camera, size, invalidate } = useThree();
  const { still, detail, tier, mobile } = ctx;
  const uniforms = useMemo(() => createAuraUniforms(), []);
  const chargeOut = useRef(0);
  const slots = formation.slots;
  const tokens = useMemo(() => slots.map((s, i) => {
    const t = createToken(i);
    slotToWorld(s, t.position);
    t.appear = 1;
    return t;
  }), [slots]);
  const visuals = useRef<TokenVisual[]>([]);
  useMemo(() => {
    visuals.current = slots.map(() => ({ color: new Color(palette.aura2), numberCell: 0, roleCell: 100, filled: true }));
  }, [slots]);

  const aspect = size.width / Math.max(1, size.height);
  const base = useMemo(() => orbitPose(0, aspect, newPose(), mobile ? 1.0 : 0.82), [aspect, mobile]);
  const dist = base.pos.length();
  const pose = useMemo(() => newPose(), []);
  const t = useRef(0);

  useEffect(() => { invalidate(); }, [aspect, invalidate]);
  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    if (!still) t.current += dt;
    uniforms.uTime.value = t.current;
    const az = still ? 0.25 : Math.sin(t.current * 0.125) * 0.7 + 0.15;
    const el = mobile ? 1.0 : 0.82;
    const cam = camera as PerspectiveCamera;
    pose.pos.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist);
    cam.position.copy(pose.pos);
    cam.fov = base.fov;
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    void state;
  });

  return (
    <>
      <color attach="background" args={[palette.void]} />
      <fogExp2 attach="fog" args={[palette.void, 0.03]} />
      <Pitch uniforms={uniforms} detail={detail.detail} fade={20} />
      <StadiumLights uniforms={uniforms} enabled={detail.cones} />
      <Motes uniforms={uniforms} count={Math.round(detail.motes * 0.6)} box={[16, 4.5, 20]} size={14} />
      <PlayerTokens tokens={tokens} visuals={visuals} uniforms={uniforms} atlasCell={64} pulse={0.9} glowRadius={0.36} cards={false} still={still} />
      {tier !== 'low' && <AuraPostFX mood="tactics" charge={chargeOut} />}
    </>
  );
}

export function TacticsTeaserScene({ formation, className = '', paused, mobile, onReady }: TacticsTeaserSceneProps) {
  return (
    <SceneCanvas
      name="tactics-teaser"
      className={className}
      fallback={<TacticsTeaserFallback formation={formation} className="absolute inset-0" />}
      camera={{ position: [0, 9, 9], fov: 36, far: 140 }}
      paused={paused}
      mobile={mobile}
      onReady={onReady}
      lowGlow="radial-gradient(ellipse at 50% 55%, color-mix(in srgb, var(--aura-1) 28%, transparent) 0%, transparent 60%)"
    >
      {(ctx) => <TeaserRig ctx={ctx} formation={formation} />}
    </SceneCanvas>
  );
}

export default TacticsTeaserScene;
