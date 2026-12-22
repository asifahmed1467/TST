// OrbitRings — 3 thin emissive tori at different tilts; one revolution per 20-40s (§17.6 Orbit).
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Group, MeshBasicMaterial, TorusGeometry } from 'three';
import { createAuraUniforms } from '../uniforms';
import type { AuraUniforms } from '../uniforms';

interface RingSpec { r: number; tilt: [number, number, number]; period: number; color: 'A' | 'B' | 'accent'; tube: number }

const SPECS: RingSpec[] = [
  { r: 1.9, tilt: [1.2, 0.2, 0], period: 24, color: 'A', tube: 0.012 },
  { r: 2.35, tilt: [0.5, 0.9, 0.3], period: 32, color: 'B', tube: 0.01 },
  { r: 2.8, tilt: [-0.7, 0.3, 0.8], period: 40, color: 'accent', tube: 0.008 },
];

export interface OrbitRingsProps {
  uniforms?: AuraUniforms;
  still?: boolean;
  /** Extra angular speed multiplier the animation engineer can drive. */
  speedRef?: { current: number };
}

export function OrbitRings({ uniforms: shared, still = false, speedRef }: OrbitRingsProps) {
  const uniforms = useMemo(() => shared ?? createAuraUniforms(), [shared]);
  const groups = useRef<(Group | null)[]>([]);
  const geos = useMemo(() => SPECS.map((s) => new TorusGeometry(s.r, s.tube, 6, 96)), []);
  const mats = useMemo(
    () => SPECS.map(() => new MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false })),
    [],
  );
  const tmp = useMemo(() => new Color(), []);

  useFrame((_, dt) => {
    const k = speedRef?.current ?? 1;
    const boost = uniforms.uCharge.value;
    for (let i = 0; i < SPECS.length; i++) {
      const s = SPECS[i];
      const g = groups.current[i];
      if (g && !still) g.rotation.z += ((Math.PI * 2) / s.period) * dt * k * (1 + boost * 1.5);
      const src = s.color === 'A' ? uniforms.uAuraA.value : s.color === 'B' ? uniforms.uAuraB.value : uniforms.uAccent.value;
      // >1 multiplier so bloom picks the rings up; always tinted (never flat white)
      mats[i].color.copy(tmp.copy(src).multiplyScalar(1.6 + boost * 1.2));
      mats[i].opacity = Math.min(1, 0.7 * uniforms.uIntensity.value);
    }
  });

  return (
    <group>
      {SPECS.map((s, i) => (
        <group key={i} rotation={s.tilt}>
          <group ref={(el) => { groups.current[i] = el; }}>
            <mesh geometry={geos[i]} material={mats[i]} />
          </group>
        </group>
      ))}
    </group>
  );
}

export default OrbitRings;
