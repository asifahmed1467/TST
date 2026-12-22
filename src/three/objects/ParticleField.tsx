// ParticleField — Points + custom shader, additive, size-attenuated embers drifting upward.
// Count by tier: 6000 / 3000 / 1200 (§9.2).
import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial } from 'three';
import type { IUniform } from 'three';
import { useEffectiveQuality } from '@/store/useAppStore';
import type { QualityTier } from '@/store/useAppStore';
import { createAuraUniforms } from '../uniforms';
import type { AuraUniforms } from '../uniforms';
import { shaders } from '../shaders';
import { isMobileDevice, mobileScale } from '../utils/perf';

export const PARTICLE_COUNT: Record<QualityTier, number> = { high: 4200, medium: 1800, low: 800 };

const HEIGHT = 9;

export interface ParticleFieldProps {
  uniforms?: AuraUniforms;
  count?: number;
  still?: boolean;
  /** 0..1 radial burst (Surge). Decay it from the outside. */
  burst?: IUniform<number>;
}

export function ParticleField({ uniforms: shared, count, still = false, burst }: ParticleFieldProps) {
  const tier = useEffectiveQuality();
  const phone = useMemo(isMobileDevice, []);
  const n = count ?? mobileScale(PARTICLE_COUNT[tier], phone, 0.55);
  const dpr = useThree((s) => s.viewport.dpr);
  const uniforms = useMemo(() => shared ?? createAuraUniforms(), [shared]);

  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      // hollow-ish shell so the core stays clear: radius 2.2..7
      const r = 2.2 + Math.pow(Math.random(), 0.7) * 4.8;
      const th = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(th) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * HEIGHT;
      pos[i * 3 + 2] = Math.sin(th) * r * 0.7 - 1.5;
      seed[i * 4] = Math.random();
      seed[i * 4 + 1] = Math.random();
      seed[i * 4 + 2] = Math.random();
      seed[i * 4 + 3] = Math.random();
    }
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new BufferAttribute(seed, 4));
    return g;
  }, [n]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          ...(uniforms as unknown as Record<string, IUniform>),
          uFlow: { value: 0 },
          uBurst: burst ?? { value: 0 },
          uPixelRatio: { value: 1 },
          uHeight: { value: HEIGHT },
          uSize: { value: 6 },
        },
        vertexShader: shaders.particles.vert,
        fragmentShader: shaders.particles.frag,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [uniforms, burst],
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame((_, dt) => {
    material.uniforms.uPixelRatio.value = dpr;
    if (still) return;
    // Charge: particle speed x2.5 (§17.6); integrated so there is no jump
    material.uniforms.uFlow.value += Math.min(dt, 0.05) * (1 + 1.5 * uniforms.uCharge.value);
  });

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={0} />;
}

export default ParticleField;
