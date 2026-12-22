// Per-scene detail table keyed by quality tier (§9.2). DPR cap / bloom come from QUALITY_PRESETS (hooks/useQualityTier);
// this adds the knobs only the 3D scenes care about. LOW = bloom off (AuraPostFX renders nothing, scenes show a CSS glow).
import type { QualityTier } from '@/store/useAppStore';

export interface SceneDetail {
  /** canvas DPR cap */
  dpr: number;
  /** floating dust motes in the pitch / trophy scenes */
  motes: number;
  /** stadium light cones in the pitch scene */
  cones: boolean;
  /** 0..1 shader detail (pitch stripes, secondary grid) */
  detail: number;
  /** token atlas cell size (px) */
  atlasCell: number;
  /** lathe / tube radial segments */
  radial: number;
  /** procedural environment cube resolution */
  envRes: number;
  /** gold clearcoat layer */
  clearcoat: boolean;
  /** god-ray shafts */
  rays: number;
  portalParticles: number;
  portalRings: number;
  /** MSAA */
  antialias: boolean;
}

export const SCENE_DETAIL: Record<QualityTier, SceneDetail> = {
  high: { dpr: 1.5, motes: 140, cones: true, detail: 1, atlasCell: 128, radial: 64, envRes: 128, clearcoat: true, rays: 9, portalParticles: 1600, portalRings: 6, antialias: true },
  medium: { dpr: 1.25, motes: 70, cones: true, detail: 0.6, atlasCell: 96, radial: 40, envRes: 64, clearcoat: true, rays: 6, portalParticles: 900, portalRings: 5, antialias: false },
  low: { dpr: 1, motes: 0, cones: false, detail: 0, atlasCell: 64, radial: 24, envRes: 32, clearcoat: false, rays: 3, portalParticles: 380, portalRings: 4, antialias: false },
};
