/**
 * Pedestal — dark metal lathe plinth with a glowing top ring, a thin glowing band and a ground glow pool.
 *   <Pedestal uniforms={u} radius={1} height={0.5} glow={1} />    (children sit on top: y = height)
 * Glow colours + pulse come from the aura uniforms (uCharge raises it). Geometry cached per radial-segment count.
 */
import { useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { AdditiveBlending, Color, LatheGeometry, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, TorusGeometry, MeshBasicMaterial, Vector2 } from 'three';
import { palette } from '@/motion/palette';
import type { AuraUniforms } from '../uniforms';
import { shaders } from '../shaders';

export interface PedestalProps {
  uniforms: AuraUniforms;
  radius?: number;
  height?: number;
  /** 0..2 glow strength */
  glow?: number;
  radial?: number;
  position?: [number, number, number];
  children?: ReactNode;
}

export function Pedestal({ uniforms, radius = 1, height = 0.5, glow = 1, radial = 48, position, children }: PedestalProps) {
  const r = useMemo(() => {
    const prof = [[0, 0], [1.0, 0], [1.05, 0.05], [1.0, 0.12], [0.9, 0.18], [0.87, 1 - 0.1], [0.93, 1 - 0.05], [0.95, 1], [0, 1]].map(([x, y]) => new Vector2(x, y));
    const body = new LatheGeometry(prof, radial);
    const bodyMat = new MeshStandardMaterial({ color: new Color(palette.void2), metalness: 0.75, roughness: 0.32, envMapIntensity: 0.7 });
    const flat = new PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
    const mk = (ring: number, strength: number) => new ShaderMaterial({
      uniforms: { ...uniforms, uRing: { value: ring }, uStrength: { value: strength } },
      vertexShader: shaders.glowDisc.vert, fragmentShader: shaders.glowDisc.frag,
      transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    });
    const topMat = mk(0.9, 0.9 * glow);
    const poolMat = mk(0, 0.8 * glow);
    const band = new TorusGeometry(1, 0.012, 6, radial * 2); band.rotateX(Math.PI / 2);
    const bandMat = new MeshBasicMaterial({ toneMapped: false });
    bandMat.color.copy(uniforms.uAuraB.value).multiplyScalar(2.2);
    return { body, bodyMat, flat, topMat, poolMat, band, bandMat };
  }, [uniforms, glow, radial]);
  useEffect(() => () => { Object.values(r).forEach((o) => (o as { dispose?: () => void }).dispose?.()); }, [r]);

  return (
    <group position={position}>
      <mesh geometry={r.body} material={r.bodyMat} scale={[radius, height, radius]} />
      <mesh geometry={r.band} material={r.bandMat} position={[0, height * 0.42, 0]} scale={[radius * 1.02, 1, radius * 1.02]} />
      <mesh geometry={r.flat} material={r.topMat} position={[0, height + 0.006, 0]} scale={[radius * 2.1, 1, radius * 2.1]} renderOrder={2} />
      <mesh geometry={r.flat} material={r.poolMat} position={[0, 0.01, 0]} scale={[radius * 5.2, 1, radius * 5.2]} renderOrder={1} />
      <group position={[0, height, 0]}>{children}</group>
    </group>
  );
}

export default Pedestal;
