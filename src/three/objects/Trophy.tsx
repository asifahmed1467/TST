/**
 * Trophy — procedural cup (lathe + tube handles), medal (coin on stand + ribbon) and star (extruded star on stem).
 * One merged geometry per type + one gold MeshPhysicalMaterial (shared) => 1-2 draw calls per trophy.
 * Needs an environment map for the metal look: mount <TrophyEnvironment/> once in the scene (procedural, offline).
 *
 *   <Trophy type="cup" scale={1} />        ref -> THREE.Group (spin it: ref.current.rotation.y)
 *   TROPHY_HEIGHT[type]                    unscaled height in world units (cup 1.64, medal 2.0, star 1.8)
 *
 * Gold = club.theme.legend (club.config); ribbon = aura-1 / aura-2. Geometries/materials are cached at module level
 * (tiny, shared across scenes; never disposed on unmount on purpose so remounts are free).
 */
import { forwardRef, useMemo } from 'react';
import {
  BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Mesh,
  MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, Shape, SplineCurve, TubeGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { palette } from '@/motion/palette';
import type { TrophyType } from '@/types/trophy';

export const TROPHY_HEIGHT: Record<TrophyType, number> = { cup: 1.64, medal: 2.0, star: 1.8 };

function merge(list: BufferGeometry[]): BufferGeometry {
  const prepared = list.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(ng.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') ng.deleteAttribute(k);
    return ng;
  });
  return mergeGeometries(prepared, false) ?? prepared[0];
}

const spline = (pts: [number, number][], n: number) => new SplineCurve(pts.map(([x, y]) => new Vector2(x, y))).getPoints(n);
function dedupe(pts: Vector2[]): Vector2[] {
  const out: Vector2[] = [];
  for (const p of pts) if (!out.length || out[out.length - 1].distanceTo(p) > 1e-4) out.push(p);
  return out;
}

function cupProfile(): Vector2[] {
  const base = spline([[0.0, 0.0], [0.52, 0.0], [0.56, 0.05], [0.5, 0.13], [0.32, 0.2], [0.16, 0.28], [0.12, 0.4], [0.13, 0.54], [0.2, 0.62], [0.2, 0.68], [0.12, 0.74], [0.1, 0.82]], 40);
  const bowl = spline([[0.1, 0.82], [0.22, 0.88], [0.42, 1.0], [0.56, 1.2], [0.6, 1.44], [0.56, 1.62]], 28);
  const rim = [new Vector2(0.52, 1.65), new Vector2(0.5, 1.6)];
  const inner = spline([[0.5, 1.6], [0.48, 1.4], [0.38, 1.14], [0.0, 1.04]], 18);
  return dedupe([...base, ...bowl, ...rim, ...inner]);
}

function starShape(outer: number, inner: number): Shape {
  const s = new Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}

interface Built { gold: BufferGeometry; ribbon?: BufferGeometry }
const geoCache = new Map<string, Built>();

function build(type: TrophyType, radial: number): Built {
  const key = `${type}:${radial}`;
  const hit = geoCache.get(key);
  if (hit) return hit;
  let out: Built;
  if (type === 'cup') {
    const lathe = new LatheGeometry(cupProfile(), radial);
    const mk = (sx: number) => {
      const c = new CatmullRomCurve3([[0.5, 1.46], [0.78, 1.6], [0.98, 1.42], [0.93, 1.17], [0.62, 1.04], [0.4, 1.02]].map(([x, y]) => new Vector3(x * sx, y, 0)));
      return new TubeGeometry(c, 28, 0.042, Math.max(6, Math.round(radial / 6)), false);
    };
    out = { gold: merge([lathe, mk(1), mk(-1)]) };
  } else if (type === 'medal') {
    const base = new LatheGeometry(dedupe(spline([[0, 0], [0.5, 0], [0.54, 0.05], [0.48, 0.12], [0.26, 0.2], [0.1, 0.3]], 12)), radial);
    const rod = new CylinderGeometry(0.035, 0.035, 1.6, 8); rod.translate(0, 0.9, -0.1);
    const coin = new LatheGeometry([[0, -0.05], [0.5, -0.05], [0.56, 0], [0.5, 0.05], [0.4, 0.05], [0.38, 0.09], [0, 0.09]].map(([x, y]) => new Vector2(x, y)), radial);
    coin.rotateX(Math.PI / 2);
    const star = new ExtrudeGeometry(starShape(0.27, 0.12), { depth: 0.03, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 });
    star.translate(0, 0, 0.09);
    const medal = merge([coin, star]);
    medal.rotateX(-0.1); medal.translate(0, 1.15, 0.02);
    const rib = merge([
      new PlaneGeometry(0.2, 0.62).rotateZ(0.42).translate(-0.17, 1.82, 0.0),
      new PlaneGeometry(0.2, 0.62).rotateZ(-0.42).translate(0.17, 1.82, 0.0),
    ]);
    out = { gold: merge([base, rod, medal]), ribbon: rib };
  } else {
    const stand = new LatheGeometry(dedupe(spline([[0, 0], [0.5, 0], [0.54, 0.05], [0.5, 0.12], [0.3, 0.2], [0.12, 0.3], [0.1, 0.45], [0.1, 0.62]], 24)), radial);
    const star = new ExtrudeGeometry(starShape(0.66, 0.29), { depth: 0.12, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2 });
    star.translate(0, 0, -0.06); star.translate(0, 1.2, 0);
    out = { gold: merge([stand, star]) };
  }
  geoCache.set(key, out);
  return out;
}

let goldMats: Record<string, MeshPhysicalMaterial> = {};
function goldMaterial(clearcoat: boolean): MeshPhysicalMaterial {
  const k = clearcoat ? 'cc' : 'plain';
  if (!goldMats[k]) {
    goldMats[k] = new MeshPhysicalMaterial({
      color: new Color(palette.legend),
      metalness: 1,
      roughness: 0.2,
      clearcoat: clearcoat ? 0.6 : 0,
      clearcoatRoughness: 0.15,
      envMapIntensity: 1.7,
      emissive: new Color(palette.legend),
      emissiveIntensity: 0.1,
    });
  }
  return goldMats[k];
}
let ribbonMat: MeshStandardMaterial | null = null;
function getRibbonMat(): MeshStandardMaterial {
  return (ribbonMat ??= new MeshStandardMaterial({
    color: new Color(palette.aura1), emissive: new Color(palette.aura2), emissiveIntensity: 0.35, roughness: 0.5, metalness: 0.2, side: DoubleSide,
  }));
}
/** test / hot-reload hook */
export function _resetTrophyCaches() { geoCache.clear(); goldMats = {}; ribbonMat = null; }

export interface TrophyProps {
  type?: TrophyType;
  scale?: number;
  /** lathe radial segments (tier) */
  radial?: number;
  clearcoat?: boolean;
  position?: [number, number, number];
}

export const Trophy = forwardRef<Group, TrophyProps>(function Trophy({ type = 'cup', scale = 1, radial = 48, clearcoat = true, position }, ref) {
  const built = useMemo(() => build(type, radial), [type, radial]);
  const gold = goldMaterial(clearcoat);
  return (
    <group ref={ref} scale={scale} position={position}>
      <mesh geometry={built.gold} material={gold} />
      {built.ribbon && <mesh geometry={built.ribbon} material={getRibbonMat()} />}
    </group>
  );
});

export type { Mesh };
export default Trophy;
