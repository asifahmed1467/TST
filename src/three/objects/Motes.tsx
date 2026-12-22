// Motes — slow floating dust (additive soft points) used for atmosphere in the pitch / trophy scenes.
// Props: uniforms (shared aura uniforms), count (tier-driven; 0 renders nothing), box [x,y,z] volume, size, position.
import { useEffect, useMemo } from 'react';
import { AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial } from 'three';
import { createAuraUniforms } from '../uniforms';
import type { AuraUniforms } from '../uniforms';
import { shaders } from '../shaders';

export interface MotesProps {
  uniforms: AuraUniforms;
  count: number;
  box?: [number, number, number];
  size?: number;
  position?: [number, number, number];
}

/** deterministic pseudo-random so SSR / re-mounts are stable */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function Motes({ uniforms, count, box = [12, 5, 12], size = 14, position = [0, 0, 0] }: MotesProps) {
  const geometry = useMemo(() => {
    const r = rng(7 + count);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (r() - 0.5) * box[0];
      pos[i * 3 + 1] = r() * box[1];
      pos[i * 3 + 2] = (r() - 0.5) * box[2];
      seed[i * 4] = r(); seed[i * 4 + 1] = r(); seed[i * 4 + 2] = r(); seed[i * 4 + 3] = r();
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new BufferAttribute(seed, 4));
    return g;
  }, [count, box]);

  const material = useMemo(
    () => new ShaderMaterial({
      uniforms: {
        ...(uniforms ?? createAuraUniforms()),
        uBox: { value: { x: box[0], y: box[1], z: box[2] } },
        uPixelRatio: { value: 1 },
        uSize: { value: size },
      },
      vertexShader: shaders.motes.vert,
      fragmentShader: shaders.motes.frag,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
    [uniforms, box, size],
  );
  useEffect(() => { material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2); }, [material]);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);

  if (count <= 0) return null;
  return <points geometry={geometry} material={material} position={position} frustumCulled={false} renderOrder={2} />;
}

export default Motes;
