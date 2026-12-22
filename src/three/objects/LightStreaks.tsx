// LightStreaks — a few long thin gradient-alpha planes slowly sweeping behind the core.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import type { IUniform } from 'three';
import { createAuraUniforms } from '../uniforms';
import type { AuraUniforms } from '../uniforms';
import { shaders } from '../shaders';

const STREAKS = [
  { y: 0.6, z: -2.5, rot: 0.35, len: 11, w: 0.5, seed: 0.1, mix: 0.2, speed: 0.12 },
  { y: -0.9, z: -3.2, rot: -0.25, len: 13, w: 0.35, seed: 0.45, mix: 0.8, speed: -0.09 },
  { y: 1.8, z: -3.8, rot: 0.1, len: 10, w: 0.25, seed: 0.75, mix: 0.5, speed: 0.07 },
];

export interface LightStreaksProps { uniforms?: AuraUniforms; still?: boolean }

export function LightStreaks({ uniforms: shared, still = false }: LightStreaksProps) {
  const uniforms = useMemo(() => shared ?? createAuraUniforms(), [shared]);
  const geo = useMemo(() => new PlaneGeometry(1, 1), []);
  const mats = useMemo(
    () =>
      STREAKS.map(
        (s) =>
          new ShaderMaterial({
            uniforms: { ...(uniforms as unknown as Record<string, IUniform>), uSeed: { value: s.seed }, uMixAmt: { value: s.mix } },
            vertexShader: shaders.streaks.vert,
            fragmentShader: shaders.streaks.frag,
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            side: DoubleSide,
          }),
      ),
    [uniforms],
  );
  const meshes = useRef<(Mesh | null)[]>([]);
  useEffect(() => () => { geo.dispose(); mats.forEach((m) => m.dispose()); }, [geo, mats]);

  useFrame(() => {
    if (still) return;
    const t = uniforms.uTime.value;
    for (let i = 0; i < STREAKS.length; i++) {
      const s = STREAKS[i];
      const m = meshes.current[i];
      if (m) m.position.x = Math.sin(t * s.speed + s.seed * 10) * 2.2;
    }
  });

  return (
    <group>
      {STREAKS.map((s, i) => (
        <mesh
          key={i}
          ref={(el) => { meshes.current[i] = el; }}
          geometry={geo}
          material={mats[i]}
          position={[0, s.y, s.z]}
          rotation={[0, 0, s.rot]}
          scale={[s.len, s.w, 1]}
          renderOrder={-1}
        />
      ))}
    </group>
  );
}

export default LightStreaks;
