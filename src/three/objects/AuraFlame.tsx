/**
 * AuraFlame — shader-based aura flame around a photo silhouette (§4.6, mood 'spotlight').
 *
 * <AuraFlame/> (R3F object, use inside any <Canvas>)
 *   photoTexture   Texture whose ALPHA is the silhouette (cut-out PNG). Omit / hasMask=false -> elliptical mask.
 *   hasMask        true when photoTexture carries real alpha (photoCutout). Default false.
 *   size           [w, h] of the PHOTO in world units; the flame quad is size * pad (default pad [1.55, 1.4]).
 *   uniforms       AuraUniforms (§17.7); drive uCharge / uIntensity from outside. Own set created if omitted.
 *   Renders additive, depthWrite off, renderOrder 0 (put the photo at renderOrder >= 1 in front of it).
 *
 * <SpotlightAura/> (self-contained canvas, lazy-load it) -- see the doc block above that component.
 */
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, Group, MathUtils, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';
import type { IUniform, Texture } from 'three';
import { palette, tierColor } from '@/motion/palette';
import { useEffectiveQuality } from '@/store/useAppStore';
import { QUALITY_PRESETS } from '@/hooks/useQualityTier';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { Tier } from '@/types/player';
import { createAuraUniforms } from '../uniforms';
import type { AuraUniforms } from '../uniforms';
import { shaders } from '../shaders';
import { AuraPostFX } from '../effects/AuraPostFX';
import { SceneBoundary, useSceneActive, webglAvailable } from '../utils/sceneSupport';
import { SpotlightAuraFallback } from '../fallbacks';
import { getEmptyTexture, getFeatherTexture, getVoidFadeTexture, useImageTexture } from '../utils/cardTextures';

const PLANE = new PlaneGeometry(1, 1);
const DEFAULT_PAD: [number, number] = [1.55, 1.4];

export interface AuraFlameProps {
  photoTexture?: Texture | null;
  hasMask?: boolean;
  size: [number, number];
  pad?: [number, number];
  uniforms?: AuraUniforms;
  position?: [number, number, number];
}

export function AuraFlame({ photoTexture, hasMask = false, size, pad = DEFAULT_PAD, uniforms: shared, position = [0, 0, 0] }: AuraFlameProps) {
  const uniforms = useMemo(() => shared ?? createAuraUniforms(), [shared]);
  const padV = useMemo(() => new Vector2(pad[0], pad[1]), [pad]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          ...(uniforms as unknown as Record<string, IUniform>),
          uMask: { value: getEmptyTexture() },
          uHasMask: { value: 0 },
          uPad: { value: padV },
        },
        vertexShader: shaders.auraFlame.vert,
        fragmentShader: shaders.auraFlame.frag,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    [uniforms, padV],
  );
  useEffect(() => {
    material.uniforms.uMask.value = photoTexture ?? getEmptyTexture();
    material.uniforms.uHasMask.value = hasMask && photoTexture ? 1 : 0;
  }, [material, photoTexture, hasMask]);
  useEffect(() => () => material.dispose(), [material]);
  return <mesh geometry={PLANE} material={material} position={position} scale={[size[0] * pad[0], size[1] * pad[1], 1]} renderOrder={0} />;
}

// ------------------------------------------------------------------------------------------------
export interface SpotlightAuraHandle {
  setCharge: (v: number) => void;
  setIntensity: (v: number) => void;
  getControls: () => { charge: number; intensity: number; readonly uniforms: AuraUniforms };
}
export interface SpotlightAuraProps {
  /** Player photo URL; undefined or failing -> /players/_silhouette.svg. */
  photo?: string;
  /** Use the photo's alpha as the flame silhouette (PNG cut-out). Otherwise an elliptical mask is used. */
  photoCutout?: boolean;
  tier?: Tier;
  /** Accessible description of the photo (the canvas itself is a single role=img). */
  alt?: string;
  className?: string;
  paused?: boolean;
}

export { SpotlightAuraFallback };

interface SceneProps {
  photo?: string;
  cutout: boolean;
  tier: Tier;
  uniforms: AuraUniforms;
  ctl: { current: { charge: number; intensity: number; hover: boolean } };
  chargeOut: { current: number };
  still: boolean;
  maxH: number;
}

function SpotlightRig({ photo, cutout, tier, uniforms, ctl, chargeOut, still, maxH }: SceneProps) {
  const { size, pointer, invalidate } = useThree();
  const img = useImageTexture(photo, maxH);
  const group = useRef<Group>(null);
  const clock = useRef(2);
  const hover = useRef(0);
  const hasMask = cutout && !!img && !img.isFallback;
  const aspect = img?.aspect ?? 2 / 3;
  const ph = Math.min(size.height * 0.78, (size.width * 0.78) / aspect);
  const pw = ph * aspect;

  useEffect(() => { uniforms.uAccent.value.set(tierColor[tier]); invalidate(); }, [tier, uniforms, invalidate]);

  const photoMat = useMemo(
    () => new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, color: 0x999999 }),
    [],
  );
  useEffect(() => {
    photoMat.map = img?.texture ?? null;
    photoMat.alphaMap = hasMask ? getVoidFadeTexture() : getFeatherTexture();
    photoMat.needsUpdate = true;
    invalidate();
  }, [photoMat, img, hasMask, invalidate]);
  useEffect(() => () => photoMat.dispose(), [photoMat]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    if (!still) clock.current += dt;
    uniforms.uTime.value = clock.current;
    const c = ctl.current;
    hover.current = MathUtils.damp(hover.current, c.hover ? 1 : 0, 4, dt);
    const charge = Math.max(c.charge, hover.current);
    uniforms.uCharge.value = charge;
    uniforms.uIntensity.value = c.intensity * (1 + 0.4 * charge);
    chargeOut.current = charge;
    uniforms.uPointer.value.lerp(pointer, 0.05);
    if (group.current && !still) {
      group.current.position.x = uniforms.uPointer.value.x * 8;
      group.current.position.y = uniforms.uPointer.value.y * 5;
    }
    if (still && (Math.abs(hover.current - (c.hover ? 1 : 0)) > 0.002 || c.charge > 0)) invalidate();
  });

  if (!img) return null;
  return (
    <group ref={group}>
      <AuraFlame photoTexture={img.texture} hasMask={hasMask} size={[pw, ph]} uniforms={uniforms} />
      <mesh geometry={PLANE} material={photoMat} scale={[pw, ph, 1]} position={[0, 0, 0.1]} renderOrder={1} />
    </group>
  );
}

/**
 * SpotlightAura — self-contained canvas (§4.6): the photo with a shader aura flame around its silhouette.
 * Lazy-load this module. Fills its (relatively positioned) parent; give the parent the photo's aspect.
 *
 *   <SpotlightAura ref={ref} photo={p.photo} photoCutout={p.photoCutout} tier={p.tier} alt={`${p.name} portrait`} />
 *   ref: setCharge(0..1) | setIntensity(0..1+) (Ignite: tween 0 -> 1) | getControls() live { charge, intensity, uniforms }
 *
 * mood 'spotlight' post-FX (bloom 1.4 / threshold 0.15) via AuraPostFX; hover charges the flame; DPR cap by quality tier;
 * frameloop 'demand' off-screen / hidden tab / reduced motion; no WebGL or context error -> <SpotlightAuraFallback/>.
 * The rise-in / light burst on scroll is the Animation Engineer's job (animate the wrapper + setIntensity).
 */
export const SpotlightAura = forwardRef<SpotlightAuraHandle, SpotlightAuraProps>(function SpotlightAura(
  { photo, photoCutout = false, tier = 'legend', alt = '', className = '', paused = false },
  ref,
) {
  const q = useEffectiveQuality();
  const preset = QUALITY_PRESETS[q];
  const reduced = useReducedMotion();
  const [supported, setSupported] = useState(() => webglAvailable());
  const wrap = useRef<HTMLDivElement>(null);
  const active = useSceneActive(wrap, paused);
  const uniforms = useMemo(() => createAuraUniforms(tierColor[tier]), [tier]);
  const ctl = useRef({ charge: 0, intensity: 1, hover: false });
  const chargeOut = useRef(0);
  const invalidateRef = useRef<(() => void) | null>(null);

  const controls = useMemo(
    () => ({
      get charge() { return ctl.current.charge; },
      set charge(v: number) { ctl.current.charge = v; invalidateRef.current?.(); },
      get intensity() { return ctl.current.intensity; },
      set intensity(v: number) { ctl.current.intensity = v; invalidateRef.current?.(); },
      uniforms,
    }),
    [uniforms],
  );
  useImperativeHandle(ref, () => ({
    setCharge: (v) => { controls.charge = v; },
    setIntensity: (v) => { controls.intensity = v; },
    getControls: () => controls,
  }), [controls]);

  if (!supported) return <SpotlightAuraFallback photo={photo} tier={tier} alt={alt} className={className} />;
  const still = reduced;
  const frameloop = active && !still ? 'always' : 'demand';
  return (
    <div
      ref={wrap}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={className}
      style={{
        position: 'absolute', inset: 0,
        // feather the canvas rectangle into the page (the canvas carries an opaque void backdrop when bloom is on)
        maskImage: 'radial-gradient(ellipse at 50% 50%, #000 52%, transparent 78%)',
        WebkitMaskImage: 'radial-gradient(ellipse at 50% 50%, #000 52%, transparent 78%)',
      }}
      onPointerEnter={() => { ctl.current.hover = true; invalidateRef.current?.(); }}
      onPointerLeave={() => { ctl.current.hover = false; invalidateRef.current?.(); }}
    >
      {preset.bloom === 'off' && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: `radial-gradient(ellipse at 50% 52%, color-mix(in srgb, ${tierColor[tier]} 35%, transparent) 0%, transparent 60%)` }}
        />
      )}
      <SceneBoundary fallback={<SpotlightAuraFallback photo={photo} tier={tier} alt="" className="" />} onError={() => setSupported(false)}>
        <Canvas
          orthographic
          frameloop={frameloop}
          dpr={[1, preset.dprCap]}
          camera={{ position: [0, 0, 10], zoom: 1, near: 0.1, far: 50 }}
          gl={{ antialias: false, alpha: true, powerPreference: 'high-performance', stencil: false }}
          style={{ position: 'absolute', inset: 0 }}
          onCreated={({ invalidate }) => { invalidateRef.current = invalidate; invalidate(); }}
        >
          {preset.bloom !== 'off' && <color attach="background" args={[palette.void]} />}
          <SpotlightRig
            photo={photo}
            cutout={photoCutout}
            tier={tier}
            uniforms={uniforms}
            ctl={ctl}
            chargeOut={chargeOut}
            still={still}
            maxH={q === 'high' ? 1200 : 900}
          />
          {preset.bloom !== 'off' && <AuraPostFX mood="spotlight" charge={chargeOut} />}
        </Canvas>
      </SceneBoundary>
    </div>
  );
});

export default SpotlightAura;
