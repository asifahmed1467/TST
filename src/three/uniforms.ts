// Aura shader uniform contract §17.7 — the seam between threejs-engineer and animation-engineer.
// Changed only by lead-architect.
import { Color, Vector2 } from 'three';
import type { IUniform } from 'three';
import { palette } from '@/motion/palette';

export interface AuraUniforms {
  uTime: IUniform<number>; // seconds
  uAuraA: IUniform<Color>; // --aura-1 (from club.config)
  uAuraB: IUniform<Color>; // --aura-2
  uAccent: IUniform<Color>; // tier color for this object
  uIntensity: IUniform<number>; // 0..1 base, up to 2 when charged
  uCharge: IUniform<number>; // 0..1, driven by hover/scroll
  uPointer: IUniform<Vector2>; // -1..1 normalized pointer
}

export function createAuraUniforms(accent: string = palette.aura1): AuraUniforms {
  return {
    uTime: { value: 0 },
    uAuraA: { value: new Color(palette.aura1) },
    uAuraB: { value: new Color(palette.aura2) },
    uAccent: { value: new Color(accent) },
    uIntensity: { value: 1 },
    uCharge: { value: 0 },
    uPointer: { value: new Vector2(0, 0) },
  };
}

/** GLSL declarations to prepend to any aura shader. */
export const AURA_UNIFORM_GLSL = /* glsl */ `
uniform float uTime;
uniform vec3  uAuraA;
uniform vec3  uAuraB;
uniform vec3  uAccent;
uniform float uIntensity;
uniform float uCharge;
uniform vec2  uPointer;
`;
