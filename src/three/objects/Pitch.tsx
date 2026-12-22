/**
 * Pitch + StadiumLights — the tactics-board floor (§5.3) and the teaser's tilted pitch (§4.7).
 *
 *   <Pitch uniforms={u} detail={1} />           dark turf, glowing FIFA-proportion markings, tron grid fading to void, goals
 *   <StadiumLights uniforms={u} enabled />      4 corner pylons with additive light cones (instanced)
 *   PITCH_W / PITCH_L                           world size (6.8 x 10.5, 68:105). Own goal at +z, opponent goal at -z.
 *   slotToWorld(slot, out)                      formation slot (x 0..1 left->right, y 0..1 own goal -> opponent) -> world XZ (out.y = 0)
 *
 * Shaders read every colour from the §17.7 uniforms (uAuraA grid/turf, uAuraB lines) — no literal hex in GLSL.
 */
import { useEffect, useMemo } from 'react';
import {
  AdditiveBlending, BoxGeometry, Color, CylinderGeometry, DoubleSide, EdgesGeometry, InstancedMesh, LineBasicMaterial, Matrix4, MeshBasicMaterial,
  PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, Vector2, Vector3,
} from 'three';
import { palette } from '@/motion/palette';
import type { FormationSlot } from '@/types/formation';
import type { AuraUniforms } from '../uniforms';
import { shaders } from '../shaders';

export const PITCH_W = 6.8;
export const PITCH_L = 10.5;

export function slotToWorld(slot: { x: number; y: number }, out: Vector3): Vector3 {
  return out.set((slot.x - 0.5) * PITCH_W, 0, PITCH_L / 2 - slot.y * PITCH_L);
}
export const slotKey = (s: FormationSlot) => `${s.role}:${s.x.toFixed(3)}:${s.y.toFixed(3)}`;

const FLOOR = 90;

export interface PitchProps {
  uniforms: AuraUniforms;
  /** 0..1 shader detail (tier) */
  detail?: number;
  /** distance (world) at which the grid / pitch fade to void */
  fade?: number;
  /** live 0..1 (line glow boost) */
  select?: { value: number };
}

export function Pitch({ uniforms, detail = 1, fade = 17, select }: PitchProps) {
  const geo = useMemo(() => { const g = new PlaneGeometry(FLOOR, FLOOR, 1, 1); g.rotateX(-Math.PI / 2); return g; }, []);
  const mat = useMemo(
    () => new ShaderMaterial({
      uniforms: {
        ...uniforms,
        uPitch: { value: new Vector2(PITCH_W, PITCH_L) },
        uDetail: { value: detail },
        uFade: { value: fade },
        uVoid: { value: new Color(palette.void) },
        uSelect: select ?? { value: 0 },
      },
      vertexShader: shaders.pitch.vert,
      fragmentShader: shaders.pitch.frag,
      toneMapped: false,
    }),
    [uniforms, detail, fade, select],
  );
  // Goals: wire boxes (cheap, bloom-friendly)
  const goalGeo = useMemo(() => new EdgesGeometry(new BoxGeometry(1.0, 0.34, 0.26)), []);
  const goalMat = useMemo(() => {
    const m = new LineBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.9 });
    m.color.copy(uniforms.uAuraB.value).multiplyScalar(1.8);
    return m;
  }, [uniforms]);
  useEffect(() => () => { geo.dispose(); mat.dispose(); goalGeo.dispose(); goalMat.dispose(); }, [geo, mat, goalGeo, goalMat]);

  return (
    <group>
      <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={0} />
      <lineSegments geometry={goalGeo} material={goalMat} position={[0, 0.17, PITCH_L / 2 + 0.13]} />
      <lineSegments geometry={goalGeo} material={goalMat} position={[0, 0.17, -PITCH_L / 2 - 0.13]} />
    </group>
  );
}

// ------------------------------------------------------------------------------------------------
export interface StadiumLightsProps { uniforms: AuraUniforms; enabled?: boolean; height?: number }

export function StadiumLights({ uniforms, enabled = true, height = 4.2 }: StadiumLightsProps) {
  const { cones, posts, heads } = useMemo(() => {
    const coneGeo = new CylinderGeometry(0.03, 2.3, 1, 28, 1, true);
    coneGeo.translate(0, 0, 0);
    const coneMat = new ShaderMaterial({
      uniforms: { ...uniforms },
      vertexShader: shaders.lightCone.vert,
      fragmentShader: shaders.lightCone.frag,
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false,
    });
    const postGeo = new CylinderGeometry(0.035, 0.05, 1, 8);
    const postMat = new MeshBasicMaterial({ color: new Color(palette.void2), toneMapped: false });
    const headGeo = new SphereGeometry(0.11, 12, 8);
    const headMat = new MeshBasicMaterial({ toneMapped: false });
    headMat.color.copy(uniforms.uAuraB.value).lerp(new Color(1, 1, 1), 0.5).multiplyScalar(3);
    const cones = new InstancedMesh(coneGeo, coneMat, 4);
    const posts = new InstancedMesh(postGeo, postMat, 4);
    const heads = new InstancedMesh(headGeo, headMat, 4);
    const m = new Matrix4(); const q = new Quaternion(); const s = new Vector3(); const p = new Vector3();
    const yAxis = new Vector3(0, 1, 0);
    const tops: Vector3[] = [];
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) => {
      const top = new Vector3(sx * (PITCH_W / 2 + 1.0), height, sz * (PITCH_L / 2 + 1.0));
      tops.push(top);
      const target = new Vector3(-sx * PITCH_W * 0.12, 0, -sz * PITCH_L * 0.2);
      const dir = top.clone().sub(target); const len = dir.length(); dir.normalize();
      q.setFromUnitVectors(yAxis, dir);
      p.copy(top).add(target).multiplyScalar(0.5);
      cones.setMatrixAt(i, m.compose(p, q, s.set(1, len, 1)));
      posts.setMatrixAt(i, m.compose(p.set(top.x, height / 2, top.z), q.identity(), s.set(1, height, 1)));
      heads.setMatrixAt(i, m.compose(top, q.identity(), s.set(1, 1, 1)));
    });
    [cones, posts, heads].forEach((im) => { im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; });
    cones.renderOrder = 1;
    return { cones, posts, heads };
  }, [uniforms, height]);
  useEffect(() => () => {
    [cones, posts, heads].forEach((im) => { im.geometry.dispose(); (im.material as ShaderMaterial).dispose(); im.dispose(); });
  }, [cones, posts, heads]);
  if (!enabled) return null;
  return (
    <group>
      <primitive object={posts} />
      <primitive object={heads} />
      <primitive object={cones} />
    </group>
  );
}
