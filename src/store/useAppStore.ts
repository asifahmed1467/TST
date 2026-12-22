import { create } from 'zustand';

export type QualityTier = 'high' | 'medium' | 'low';
export type GraphicsSetting = 'auto' | QualityTier;

interface AppState {
  /** Sound is OFF by default; persisted in localStorage. */
  audioOn: boolean;
  setAudioOn: (on: boolean) => void;
  toggleAudio: () => void;

  /** Detected tier (written by useQualityTier) and user override. */
  quality: QualityTier;
  graphics: GraphicsSetting;
  setQuality: (q: QualityTier) => void;
  setGraphics: (g: GraphicsSetting) => void;

  selectedPlayerSlug: string | null;
  selectPlayer: (slug: string | null) => void;

  /** Intro loader finished (or skipped). */
  loaderDone: boolean;
  setLoaderDone: (done: boolean) => void;

  webglOk: boolean;
  setWebglOk: (ok: boolean) => void;
}

const read = (k: string): string | null => {
  try { return localStorage.getItem(k); } catch { return null; }
};
const write = (k: string, v: string) => {
  try { localStorage.setItem(k, v); } catch { /* storage unavailable */ }
};

export const useAppStore = create<AppState>((set, get) => ({
  audioOn: read('aura.audio') !== '0', // music on by default; a saved '0' (user muted) wins
  setAudioOn: (on) => { write('aura.audio', on ? '1' : '0'); set({ audioOn: on }); },
  toggleAudio: () => get().setAudioOn(!get().audioOn),

  quality: 'high',
  graphics: (read('aura.graphics') as GraphicsSetting | null) ?? 'auto',
  setQuality: (quality) => set({ quality }),
  setGraphics: (graphics) => { write('aura.graphics', graphics); set({ graphics }); },

  selectedPlayerSlug: null,
  selectPlayer: (selectedPlayerSlug) => set({ selectedPlayerSlug }),

  loaderDone: false,
  setLoaderDone: (loaderDone) => set({ loaderDone }),

  webglOk: true,
  setWebglOk: (webglOk) => set({ webglOk }),
}));

/** Effective tier: user override wins over detected. */
export const useEffectiveQuality = (): QualityTier =>
  useAppStore((s) => (s.graphics === 'auto' ? s.quality : s.graphics));
