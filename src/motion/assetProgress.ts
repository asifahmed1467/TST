// Lightweight real-asset progress tracker for the Loader (§4.1).
// Avoids statically importing three / drei into the entry chunk: the 3D chunk is loaded
// dynamically (it is needed by the hero anyway, so this is a preload, not extra weight),
// and THREE.DefaultLoadingManager (what drei's useProgress reads too) is wrapped lazily.
import { fxLoader } from './tokens';

type Stage = 'dom' | 'fonts' | 'chunk' | 'items';
const WEIGHT: Record<Stage, number> = { dom: 0.3, fonts: 0.15, chunk: 0.25, items: 0.3 };

/** Subscribes to real progress (0..1, monotonic). Returns a disposer. */
export function trackAssetProgress(onUpdate: (p: number) => void, opts: { preloadScene?: boolean } = {}): () => void {
  const v: Record<Stage, number> = { dom: 0, fonts: 0, chunk: 0, items: 0 };
  let disposed = false;
  let last = 0;
  const cleanups: Array<() => void> = [];

  const emit = () => {
    if (disposed) return;
    const p = (Object.keys(v) as Stage[]).reduce((a, k) => a + v[k] * WEIGHT[k], 0);
    last = Math.max(last, Math.min(1, p));
    onUpdate(last >= 0.999 ? 1 : last);
  };
  const set = (k: Stage, n: number) => {
    v[k] = Math.max(v[k], Math.min(1, n));
    emit();
  };

  // DOM / window load.
  if (document.readyState === 'complete') set('dom', 1);
  else {
    set('dom', document.readyState === 'interactive' ? 0.6 : 0.1);
    const onLoad = () => set('dom', 1);
    window.addEventListener('load', onLoad, { once: true });
    cleanups.push(() => window.removeEventListener('load', onLoad));
  }

  // Fonts.
  if (document.fonts?.ready) void document.fonts.ready.then(() => set('fonts', 1)).catch(() => set('fonts', 1));
  else set('fonts', 1);

  // 3D chunk + DefaultLoadingManager items.
  if (opts.preloadScene) {
    let settleId = 0;
    void Promise.all([import('three'), import('@/three/scenes/HeroScene')])
      .then(([THREE]) => {
        set('chunk', 1);
        const m = THREE.DefaultLoadingManager;
        const prev = { onStart: m.onStart, onProgress: m.onProgress, onLoad: m.onLoad };
        let started = false;
        m.onStart = (...a) => {
          started = true;
          window.clearTimeout(settleId);
          prev.onStart?.(...a);
        };
        m.onProgress = (url, loaded, total) => {
          if (total > 0) set('items', (loaded / total) * 0.98);
          prev.onProgress?.(url, loaded, total);
        };
        m.onLoad = () => {
          set('items', 1);
          prev.onLoad?.();
        };
        cleanups.push(() => {
          m.onStart = prev.onStart;
          m.onProgress = prev.onProgress;
          m.onLoad = prev.onLoad;
        });
        // No textures requested shortly after the chunk arrived -> nothing to wait for.
        settleId = window.setTimeout(() => {
          if (!started) set('items', 1);
        }, fxLoader.settle * 1000);
        cleanups.push(() => window.clearTimeout(settleId));
      })
      .catch(() => {
        set('chunk', 1);
        set('items', 1);
      });
  } else {
    set('chunk', 1);
    set('items', 1);
  }

  return () => {
    disposed = true;
    cleanups.forEach((c) => c());
  };
}
