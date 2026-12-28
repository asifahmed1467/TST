import { useEffect } from 'react';
import { useAppStore, useEffectiveQuality, type QualityTier } from '@/store/useAppStore';

export type { QualityTier };

export interface QualityPreset {
  /** Max devicePixelRatio passed to <Canvas dpr={[1, dprCap]}>. */
  dprCap: number;
  heroParticles: number;
  /** 'full' = full mipmap blur, 'half' = half-res, 'off' = no bloom (use CSS glow fallback). */
  bloom: 'full' | 'half' | 'off';
  chromaticAberration: boolean;
  /** Card aura particles: on / reduced / off. */
  cardAura: 'on' | 'reduced' | 'off';
  shadows: 'soft' | 'off';
}

export const QUALITY_PRESETS: Record<QualityTier, QualityPreset> = {
  high: { dprCap: 2, heroParticles: 6000, bloom: 'full', chromaticAberration: true, cardAura: 'on', shadows: 'soft' },
  medium: { dprCap: 1.5, heroParticles: 3000, bloom: 'half', chromaticAberration: false, cardAura: 'reduced', shadows: 'off' },
  low: { dprCap: 1, heroParticles: 1200, bloom: 'off', chromaticAberration: false, cardAura: 'off', shadows: 'off' },
};

/** Preset for the effective (override-aware) tier. */
export function useQualityPreset(): QualityPreset {
  return QUALITY_PRESETS[useEffectiveQuality()];
}

/** Synchronous WebGL support check (WebGL2 preferred, WebGL1 accepted). */
export function detectWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl') ?? canvas.getContext('experimental-webgl');
    if (!gl) return false;
    // Inside the Android app, a CPU-rendered GL context (emulators, very old devices) is unusably slow: use the 2D views.
    if ((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()) {
      const ext = (gl as WebGLRenderingContext).getExtension('WEBGL_debug_renderer_info');
      const name = ext ? String((gl as WebGLRenderingContext).getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      if (/swiftshader|llvmpipe|software/i.test(name)) return false;
    }
    (gl as WebGLRenderingContext).getExtension?.('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** Writes result of detectWebGL() to the store once. Mount near the app root. */
export function useWebGLCheck(): boolean {
  const ok = useAppStore((s) => s.webglOk);
  const setWebglOk = useAppStore((s) => s.setWebglOk);
  useEffect(() => {
    setWebglOk(detectWebGL());
  }, [setWebglOk]);
  return ok;
}

interface NavigatorHints {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

/** Pure heuristic: hardware hints -> initial tier. Exported for tests. */
export function tierFromSignals(s: {
  gpuTier?: number; // detect-gpu 0..3
  isMobile?: boolean;
  cores?: number;
  memoryGB?: number;
  screenWidth?: number;
  saveData?: boolean;
}): QualityTier {
  if (s.saveData) return 'low';
  let score = 2; // 0 low, 1 medium, 2 high
  if (s.gpuTier !== undefined) {
    if (s.gpuTier <= 1) score = Math.min(score, 0);
    else if (s.gpuTier === 2) score = Math.min(score, 1);
  }
  if (s.memoryGB !== undefined) {
    if (s.memoryGB <= 2) score = Math.min(score, 0);
    else if (s.memoryGB <= 4) score = Math.min(score, 1);
  }
  if (s.cores !== undefined) {
    if (s.cores <= 2) score = Math.min(score, 0);
    else if (s.cores <= 4) score = Math.min(score, 1);
  }
  if (s.isMobile && (s.screenWidth ?? 1024) < 768) score = Math.min(score, 1);
  return (['low', 'medium', 'high'] as const)[score];
}

const ORDER: QualityTier[] = ['low', 'medium', 'high'];
export const downgrade = (t: QualityTier): QualityTier => ORDER[Math.max(0, ORDER.indexOf(t) - 1)];

export const FPS_PROBE_MS = 2000;
export const FPS_THRESHOLD = 40;

/** Measures average fps over `ms`; resolves null if tab hidden during probe. */
function probeFps(ms: number): Promise<number | null> {
  return new Promise((resolve) => {
    let frames = 0;
    let start = 0;
    let aborted = false;
    const onVis = () => { if (document.hidden) aborted = true; };
    document.addEventListener('visibilitychange', onVis);
    const tick = (t: number) => {
      if (!start) start = t;
      else frames++;
      if (aborted) { document.removeEventListener('visibilitychange', onVis); resolve(null); return; }
      if (t - start >= ms) {
        document.removeEventListener('visibilitychange', onVis);
        resolve((frames * 1000) / (t - start));
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function detectInitialTier(): Promise<QualityTier> {
  const nav = (typeof navigator !== 'undefined' ? navigator : {}) as NavigatorHints;
  let gpuTier: number | undefined;
  let isMobile: boolean | undefined;
  try {
    const { getGPUTier } = await import('detect-gpu');
    const res = await getGPUTier();
    isMobile = res.isMobile;
    // Only trust the tier when detect-gpu actually matched a benchmark (or the GPU is blocklisted / software,
    // which is a real "low"). A FALLBACK / unsupported result carries tier 0 with NO information about the
    // GPU (unknown model, or benchmark CDN unreachable): treat as unknown so the other signals decide
    // instead of forcing every such device to LOW.
    if (res.type === 'BENCHMARK' || res.type === 'BLOCKLISTED') gpuTier = res.tier;
  } catch {
    /* offline benchmark fetch failed: rely on other signals */
  }
  return tierFromSignals({
    gpuTier,
    isMobile,
    cores: nav.hardwareConcurrency,
    memoryGB: nav.deviceMemory,
    screenWidth: typeof window !== 'undefined' ? window.screen.width : undefined,
    saveData: nav.connection?.saveData,
  });
}

let started = false;

/**
 * Mount ONCE near the app root. Detects an initial tier, then after window load
 * runs a 2s FPS probe and downgrades one step if avg fps < 40.
 * Writes the detected tier via store.setQuality. User override is applied by
 * useEffectiveQuality (graphics !== 'auto' wins). Returns the effective tier.
 */
export function useQualityTier(): QualityTier {
  const setQuality = useAppStore((s) => s.setQuality);
  useEffect(() => {
    if (started) return;
    started = true;
    let cancelled = false;
    (async () => {
      const initial = await detectInitialTier();
      if (cancelled) return;
      setQuality(initial);
      if (initial === 'low') return;
      if (document.readyState !== 'complete') {
        await new Promise<void>((r) => window.addEventListener('load', () => r(), { once: true }));
      }
      // Don't probe while the intro loader / first shader compile are hogging the main thread
      // (would downgrade fast devices). Wait for loaderDone (loader skipped => set immediately), cap 8s.
      if (!useAppStore.getState().loaderDone) {
        await new Promise<void>((r) => {
          const t = setTimeout(() => { unsub(); r(); }, 8000);
          const unsub = useAppStore.subscribe((st) => {
            if (st.loaderDone) { clearTimeout(t); unsub(); r(); }
          });
        });
      }
      // let the first frames of the hero settle before probing
      await new Promise((r) => setTimeout(r, 1500));
      if (document.hidden) return;
      if (cancelled) return;
      const fps = await probeFps(FPS_PROBE_MS);
      if (cancelled || fps === null) return;
      if (fps < FPS_THRESHOLD) setQuality(downgrade(initial));
    })();
    return () => {
      cancelled = true;
      started = false;
    };
  }, [setQuality]);
  return useEffectiveQuality();
}

export default useQualityTier;
