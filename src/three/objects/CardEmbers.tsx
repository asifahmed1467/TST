/**
 * CardEmbers — additive embers rising from the base of the ACTIVE card (§4.4), tier coloured.
 * One instance per scene; it follows `anchor` (the active card's slot group) and re-tints with `accent`.
 * Count by quality: on 90 / reduced 40 / off 0 (QUALITY_PRESETS.cardAura). `fade` (0..1 ref) hides it while flipped.
 * Procedural in the vertex shader (no per-frame CPU work except uniform writes).
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, ShaderMaterial } from 'three';
import type { IUniform } from 'three';
import type { AuraUniforms } from '../uniforms';
import { createAuraUniforms } from '../uniforms';
import { shaders } from '../shaders';

export const EMBER_COUNT = { on: 90, reduced: 40, off: 0 } as const;

export interface CardEmbersProps {
  anchor: { current: Group | null };
  shared: AuraUniforms;
  accent: string;
  count: number;
  fade?: { current: number };
  still?: boolean;
}

export function CardEmbers({ anchor, shared, accent, count, fade, still = false }: CardEmbersProps) {
  const dpr = useThree((s) => s.viewport.dpr);
  const group = useRef<Group>(null);
  const target = useMemo(() => new Color(accent), [accent]);

  const uniforms = useMemo(() => {
    const u = createAuraUniforms(accent);
    u.uTime = shared.uTime; u.uAuraA = shared.uAuraA; u.uAuraB = shared.uAuraB; u.uCharge = shared.uCharge;
    u.uIntensity = { value: 1 }; // own: faded by flip
    return u;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shared]);

  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('aSeed', new BufferAttribute(seed, 4));
    return g;
  }, [count]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { ...(uniforms as unknown as Record<string, IUniform>), uPixelRatio: { value: 1 }, uSize: { value: 5 } },
        vertexShader: shaders.cardEmbers.vert,
        fragmentShader: shaders.cardEmbers.frag,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    [uniforms],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame((_, dt) => {
    const g = group.current;
    const a = anchor.current;
    if (!g) return;
    if (a) {
      g.position.copy(a.position);
      g.rotation.y = a.rotation.y;
    }
    g.visible = !!a && a.visible;
    uniforms.uAccent.value.lerp(target, Math.min(1, dt * 6));
    const f = fade ? fade.current : 1;
    uniforms.uIntensity.value = f * 0.9;
    material.uniforms.uPixelRatio.value = dpr;
    if (still) g.visible = false; // reduced motion: no moving particles
  });

  if (count <= 0) return null;
  return (
    <group ref={group}>
      <points geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />
    </group>
  );
}

export default CardEmbers;
