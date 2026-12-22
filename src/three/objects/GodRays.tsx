// GodRays — fan of soft additive light shafts (instanced planes, 1 draw call) behind a trophy / centrepiece.
// Props: uniforms (aura uniforms; uCharge brightens), count (tier), spread (rad half-angle), length, position, alpha.
// Rays anchor at their base (y=0) and fan upward; flicker is per-shaft in the shader. No literal colours.
import { useEffect, useMemo } from 'react';
import { AdditiveBlending, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';
import type { AuraUniforms } from '../uniforms';
import { shaders } from '../shaders';

export interface GodRaysProps {
  uniforms: AuraUniforms;
  count?: number;
  spread?: number;
  length?: number;
  alpha?: number;
  position?: [number, number, number];
}

export function GodRays({ uniforms, count = 7, spread = 1.15, length = 5.5, alpha = 0.5, position = [0, 0.4, -1.4] }: GodRaysProps) {
  const mesh = useMemo(() => {
    const g = new PlaneGeometry(1, 1);
    g.translate(0, 0.5, 0);
    const seeds = new Float32Array(count);
    const m = new InstancedMesh(
      g,
      new ShaderMaterial({
        uniforms: { ...uniforms, uAlpha: { value: alpha } },
        vertexShader: shaders.godRays.vert,
        fragmentShader: shaders.godRays.frag,
        transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false,
      }),
      count,
    );
    const mat = new Matrix4(); const q = new Quaternion(); const p = new Vector3(); const s = new Vector3();
    const z = new Vector3(0, 0, 1);
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0.5 : i / (count - 1);
      const ang = (u - 0.5) * 2 * spread + Math.sin(i * 12.9898) * 0.06;
      const r = (Math.sin(i * 78.233) * 0.5 + 0.5);
      q.setFromAxisAngle(z, ang);
      m.setMatrixAt(i, mat.compose(p.set(0, 0, 0), q, s.set(0.5 + r * 0.7, length * (0.7 + 0.5 * r), 1)));
      seeds[i] = r;
    }
    const a = new InstancedBufferAttribute(seeds, 1); a.setUsage(DynamicDrawUsage);
    g.setAttribute('aSeed', a);
    m.instanceMatrix.needsUpdate = true;
    m.frustumCulled = false;
    m.renderOrder = 0;
    return m;
  }, [uniforms, count, spread, length, alpha]);
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as ShaderMaterial).dispose(); mesh.dispose(); }, [mesh]);
  if (count <= 0) return null;
  return <group position={position}><primitive object={mesh} /></group>;
}

export default GodRays;
