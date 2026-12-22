// AuraSphere — energy core: fresnel rim + simplex displacement + crest plane inside.
// Colors/charge come from the shared AuraUniforms (§17.7). Drive `uniforms.uCharge/uIntensity`.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import {
  AdditiveBlending,
  Group,
  IcosahedronGeometry,
  Mesh,
  ShaderMaterial,
  Texture,
} from 'three';
import { club } from '@/config/club.config';
import { useEffectiveQuality } from '@/store/useAppStore';
import { createAuraUniforms } from '../uniforms';
import type { AuraUniforms } from '../uniforms';
import { shaders } from '../shaders';
import { loadImageTexture } from '../utils/cardTextures';

const DETAIL = { high: 48, medium: 32, low: 16 } as const;

export interface AuraSphereProps {
  uniforms?: AuraUniforms;
  radius?: number;
  /** Crest image URL; defaults to club.config crest. */
  crestSrc?: string;
  /** Freeze rotation/time-driven motion (reduced motion). */
  still?: boolean;
  onHoverChange?: (hovered: boolean) => void;
  onSphereClick?: (e: ThreeEvent<MouseEvent>) => void;
}

export function AuraSphere({
  uniforms: shared,
  radius = 1.15,
  crestSrc = club.crest,
  still = false,
  onHoverChange,
  onSphereClick,
}: AuraSphereProps) {
  const tier = useEffectiveQuality();
  const uniforms = useMemo(() => shared ?? createAuraUniforms(), [shared]);
  const geometry = useMemo(() => new IcosahedronGeometry(radius, DETAIL[tier]), [radius, tier]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: uniforms as unknown as Record<string, { value: unknown }>,
        vertexShader: shaders.sphere.vert,
        fragmentShader: shaders.sphere.frag,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [uniforms],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  const crestRef = useRef<Mesh>(null);
  const group = useRef<Group>(null);
  const [crest, setCrest] = useState<Texture | null>(null);

  useEffect(() => {
    // Rasterise through a fixed-size canvas (SVG crests have no intrinsic size -> 'bad image data' warnings).
    // Cached + shared across scenes, so never disposed here.
    let cancelled = false;
    void loadImageTexture(crestSrc, 560, [480, 560]).then((r) => { if (!cancelled && r) setCrest(r.texture); });
    return () => { cancelled = true; };
  }, [crestSrc]);

  useFrame((_, dt) => {
    if (still) return;
    if (crestRef.current) crestRef.current.rotation.y += dt * 0.35;
    if (group.current) {
      const t = uniforms.uTime.value;
      const s = 1 + 0.03 * Math.sin(t * (Math.PI * 2 / 3.2)); // Breathe: 1 -> 1.03
      group.current.scale.setScalar(s);
    }
  });

  return (
    <group ref={group}>
      {crest && (
        <mesh ref={crestRef} renderOrder={1}>
          <planeGeometry args={[radius * 0.9, radius * 0.9 * 1.1667]} />
          <meshBasicMaterial
            map={crest}
            transparent
            toneMapped={false}
            depthWrite={false}
            opacity={0.9}
            side={2}
          />
        </mesh>
      )}
      <mesh
        geometry={geometry}
        material={material}
        renderOrder={2}
        onPointerOver={(e) => { e.stopPropagation(); onHoverChange?.(true); }}
        onPointerOut={() => onHoverChange?.(false)}
        onClick={onSphereClick}
      />
    </group>
  );
}

export default AuraSphere;
