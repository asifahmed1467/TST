/**
 * Portal — concentric rotating rings (alternating direction) around a swirling void, with particles sucked into the core.
 * One quad (ring shader) + one Points (particle shader). All animation is driven by PortalUniforms:
 *   uSpin  ring/swirl angle (CPU-integrated so speed changes never jump)   uFlow  particle flow phase
 *   uSurge 0..1 shockwave ring + particle push                              + the §17.7 aura uniforms (uCharge, uIntensity...)
 * PortalScene owns the integration (see scenes/PortalScene.tsx).
 */
import { useEffect, useMemo } from 'react';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, PlaneGeometry, ShaderMaterial } from 'three';
import type { IUniform } from 'three';
import { palette } from '@/motion/palette';
import { createAuraUniforms } from '../uniforms';
import type { AuraUniforms } from '../uniforms';
import { shaders } from '../shaders';

export interface PortalUniforms extends AuraUniforms {
  uSpin: IUniform<number>;
  uFlow: IUniform<number>;
  uSurge: IUniform<number>;
}
export function createPortalUniforms(): PortalUniforms {
  return { ...createAuraUniforms(), uSpin: { value: 0 }, uFlow: { value: 0 }, uSurge: { value: 0 } };
}

export interface PortalProps {
  uniforms: PortalUniforms;
  rings?: number;
  particles?: number;
  particleSize?: number;
}

export function Portal({ uniforms, rings = 6, particles = 1200, particleSize = 5.5 }: PortalProps) {
  const quad = useMemo(() => new PlaneGeometry(2, 2), []);
  const ringMat = useMemo(
    () => new ShaderMaterial({
      uniforms: { ...uniforms, uVoid: { value: new Color(palette.void) } },
      vertexShader: shaders.portal.vert,
      fragmentShader: shaders.portal.frag,
      defines: { RINGS: Math.max(2, rings) },
      transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false,
    }),
    [uniforms, rings],
  );
  const pGeo = useMemo(() => {
    const g = new BufferGeometry();
    const seed = new Float32Array(particles * 4);
    let s = 1234567;
    const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < particles * 4; i++) seed[i] = r();
    g.setAttribute('position', new BufferAttribute(new Float32Array(particles * 3), 3));
    g.setAttribute('aSeed', new BufferAttribute(seed, 4));
    return g;
  }, [particles]);
  const pMat = useMemo(
    () => new ShaderMaterial({
      uniforms: { ...uniforms, uPixelRatio: { value: Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio, 2) }, uSize: { value: particleSize } },
      vertexShader: shaders.portalParticles.vert,
      fragmentShader: shaders.portalParticles.frag,
      transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    }),
    [uniforms, particleSize],
  );
  useEffect(() => () => { quad.dispose(); ringMat.dispose(); pGeo.dispose(); pMat.dispose(); }, [quad, ringMat, pGeo, pMat]);

  return (
    <group>
      <mesh geometry={quad} material={ringMat} renderOrder={1} />
      <points geometry={pGeo} material={pMat} frustumCulled={false} renderOrder={2} />
    </group>
  );
}

export default Portal;
