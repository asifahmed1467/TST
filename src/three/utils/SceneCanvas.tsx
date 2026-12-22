// SceneCanvas — shared shell for the Wave 3/4 scenes (Pitch, TacticsTeaser, Trophy, TrophyTeaser, Portal).
// Handles: WebGL probe + error boundary -> static fallback, off-screen / hidden-tab -> frameloop 'demand',
// reduced motion -> 'demand' (still), DPR cap by tier, LOW-tier CSS glow (bloom off), FPS meter, invalidate().
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes, MutableRefObject, ReactNode, RefObject } from 'react';
import { Canvas } from '@react-three/fiber';
import type { RootState } from '@react-three/fiber';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useAppStore, useEffectiveQuality } from '@/store/useAppStore';
import type { QualityTier } from '@/store/useAppStore';
import { SCENE_DETAIL } from './tiers';
import type { SceneDetail } from './tiers';
import { useFpsMeter } from './fpsMeter';
import { AdaptiveQuality, dprCap, mobileScale } from './perf';
import { SceneBoundary, useMobile, useSceneActive, webglAvailable } from './sceneSupport';

export interface SceneCtx {
  tier: QualityTier;
  detail: SceneDetail;
  /** reduced motion: render on demand only, no ambient animation */
  still: boolean;
  /** on screen + tab visible + not paused */
  active: boolean;
  mobile: boolean;
  /** request one more frame (needed when frameloop is 'demand') */
  invalidate: () => void;
}

export interface SceneCanvasProps {
  /** label for the FPS meter (?fps=1) */
  name: string;
  className?: string;
  /** static fallback, rendered when WebGL is missing or the context errors */
  fallback: ReactNode;
  camera: { position: [number, number, number]; fov: number; near?: number; far?: number };
  paused?: boolean;
  mobile?: boolean;
  eventSource?: HTMLElement | RefObject<HTMLElement>;
  /** CSS background layered under the canvas on LOW tier (bloom off => CSS glow) */
  lowGlow?: string;
  /** transparent canvas (default true) */
  alpha?: boolean;
  wrapStyle?: CSSProperties;
  wrapRef?: MutableRefObject<HTMLDivElement | null>;
  wrapProps?: HTMLAttributes<HTMLDivElement>;
  onCreated?: (state: RootState) => void;
  onReady?: () => void;
  children: (ctx: SceneCtx) => ReactNode;
}

function FpsProbe({ name }: { name: string }) {
  useFpsMeter(name);
  return null;
}

export function SceneCanvas({
  name, className = '', fallback, camera, paused = false, mobile: mobileProp, eventSource, lowGlow, alpha = true,
  wrapStyle, wrapRef, wrapProps, onCreated, onReady, children,
}: SceneCanvasProps) {
  const tier = useEffectiveQuality();
  const reduced = useReducedMotion();
  const mobile = useMobile(mobileProp);
  // phones get a trimmed budget: fewer motes / particles / rays, no light cones, smaller atlas + tessellation
  const detail = useMemo<SceneDetail>(() => {
    const d = SCENE_DETAIL[tier];
    if (!mobile) return { ...d, dpr: dprCap(tier, false) };
    return {
      ...d,
      dpr: dprCap(tier, true),
      motes: mobileScale(d.motes, true, 0.4),
      cones: false,
      atlasCell: Math.min(d.atlasCell, 96),
      radial: Math.min(d.radial, 32),
      envRes: Math.min(d.envRes, 64),
      rays: Math.max(2, d.rays - 3),
      portalParticles: mobileScale(d.portalParticles, true, 0.5),
      portalRings: Math.min(d.portalRings, 4),
      antialias: false,
    };
  }, [tier, mobile]);
  const setWebglOk = useAppStore((s) => s.setWebglOk);
  const [supported, setSupported] = useState(() => webglAvailable());
  const wrap = useRef<HTMLDivElement | null>(null);
  const active = useSceneActive(wrap as RefObject<HTMLElement>, paused, supported);
  const invRef = useRef<(() => void) | null>(null);
  const invalidate = useCallback(() => invRef.current?.(), []);

  useEffect(() => { if (!supported) setWebglOk(false); }, [supported, setWebglOk]);

  const setWrap = useCallback((el: HTMLDivElement | null) => {
    wrap.current = el;
    if (wrapRef) wrapRef.current = el;
  }, [wrapRef]);

  if (!supported) {
    return <div className={className} style={{ position: 'absolute', inset: 0, ...wrapStyle }}>{fallback}</div>;
  }

  const still = reduced;
  const frameloop = active && !still ? 'always' : 'demand';
  const source = eventSource && 'current' in eventSource ? eventSource.current ?? undefined : eventSource;

  return (
    <div
      {...wrapProps}
      ref={setWrap}
      aria-hidden="true"
      className={className}
      style={{ position: 'absolute', inset: 0, ...wrapStyle }}
    >
      {tier === 'low' && lowGlow && <div className="pointer-events-none absolute inset-0" style={{ background: lowGlow }} />}
      <SceneBoundary fallback={<div className="absolute inset-0">{fallback}</div>} onError={() => setSupported(false)}>
        <Canvas
          frameloop={frameloop}
          dpr={[1, detail.dpr]}
          camera={{ position: camera.position, fov: camera.fov, near: camera.near ?? 0.1, far: camera.far ?? 120 }}
          gl={{ antialias: detail.antialias, alpha, powerPreference: 'high-performance', stencil: false }}
          eventSource={source}
          eventPrefix="client"
          style={{ position: 'absolute', inset: 0 }}
          onCreated={(state) => {
            invRef.current = state.invalidate;
            state.invalidate();
            onCreated?.(state);
            onReady?.();
          }}
        >
          <FpsProbe name={name} />
          <AdaptiveQuality />
          {children({ tier, detail, still, active, mobile, invalidate })}
        </Canvas>
      </SceneBoundary>
    </div>
  );
}
