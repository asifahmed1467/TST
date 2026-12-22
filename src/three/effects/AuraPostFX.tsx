// AuraPostFX — per-mood post-processing (§17.4) gated by quality tier (§9.2).
//  HIGH: full mipmap bloom + chromatic aberration. MEDIUM: half-res bloom, no CA. LOW: nothing
//  (callers show a CSS glow fallback). Tier is read from the store.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Bloom, ChromaticAberration, EffectComposer, Noise, Vignette } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { Vector2 } from 'three';
import { useEffectiveQuality } from '@/store/useAppStore';
import { isMobileDevice } from '../utils/perf';

export type PostFXMood = 'hero' | 'squad' | 'spotlight' | 'tactics' | 'trophy' | 'portal';

interface MoodSpec { radius?: number; bloom: number; bloomCharged: number; threshold: number; aberration: number; vignette: number; noise: number }

export const POSTFX_MOODS: Record<PostFXMood, MoodSpec> = {
  hero: { bloom: 1.2, bloomCharged: 1.8, threshold: 0.2, aberration: 0.0008, vignette: 0.5, noise: 0.05 },
  squad: { bloom: 1.0, bloomCharged: 1.3, threshold: 0.25, aberration: 0.0005, vignette: 0.45, noise: 0.04 },
  spotlight: { bloom: 1.4, bloomCharged: 1.8, threshold: 0.15, aberration: 0.0006, vignette: 0.5, noise: 0.05 },
  tactics: { bloom: 0.7, bloomCharged: 0.9, threshold: 0.35, aberration: 0, vignette: 0.4, noise: 0.03 },
  trophy: { bloom: 1.1, bloomCharged: 1.4, threshold: 0.3, aberration: 0.0004, vignette: 0.45, noise: 0.04 },
  // Join portal (§4.10): sits on the page background (transparent canvas) so no vignette / grain
  portal: { radius: 0.55, bloom: 1.0, bloomCharged: 1.6, threshold: 0.3, aberration: 0.0006, vignette: 0, noise: 0 },
};

export interface AuraPostFXProps {
  mood?: PostFXMood;
  /** Live 0..1 charge; bloom lerps bloom -> bloomCharged. */
  charge?: { current: number };
  /** Override the mood's bloom luminance threshold (squad ring: above photo luminance so faces never get hazed). */
  threshold?: number;
  smoothing?: number;
}

export function AuraPostFX({ mood = 'hero', charge, threshold, smoothing }: AuraPostFXProps) {
  const tier = useEffectiveQuality();
  const spec = POSTFX_MOODS[mood];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const bloomRef = useRef<any>(null);
  const mobile = useRef(isMobileDevice()).current;
  const offset = useRef(new Vector2(spec.aberration, spec.aberration)).current;

  useFrame(() => {
    const c = charge?.current ?? 0;
    if (bloomRef.current) bloomRef.current.intensity = spec.bloom + (spec.bloomCharged - spec.bloom) * c;
  });

  if (tier === 'low') return null;
  // Perf (desktop scroll lag fix): CA is an extra full-res pass and grain another; both dropped. Bloom is the only costly pass kept.
  const showCA = false as boolean;

  // Pass budget: HIGH desktop = bloom(mip) + CA + vignette + grain; MEDIUM / mobile = half-res bloom (+ vignette on desktop).
  // Mobile and MEDIUM drop the grain pass and render the bloom at a third of the resolution.
  const lean = true;
  const common = [
    <Bloom
      key="bloom"
      ref={bloomRef}
      intensity={spec.bloom}
      luminanceThreshold={threshold ?? spec.threshold}
      luminanceSmoothing={smoothing ?? 0.2}
      mipmapBlur={false}
      radius={spec.radius ?? 0.85}
      resolutionScale={mobile ? 0.33 : 0.5}
    />,
    ...(spec.vignette > 0 && !mobile ? [<Vignette key="vig" eskil={false} offset={0.2} darkness={spec.vignette} />] : []),
    ...(spec.noise > 0 && !lean ? [<Noise key="noise" premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={spec.noise} />] : []),
  ];

  return showCA ? (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom
        ref={bloomRef}
        intensity={spec.bloom}
        luminanceThreshold={spec.threshold}
        luminanceSmoothing={0.2}
        mipmapBlur
        radius={spec.radius ?? 0.85}
      />
      <ChromaticAberration offset={offset} radialModulation={false} modulationOffset={0} />
      <Vignette eskil={false} offset={0.2} darkness={spec.vignette} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={spec.noise} />
    </EffectComposer>
  ) : (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {common}
    </EffectComposer>
  );
}

export default AuraPostFX;
