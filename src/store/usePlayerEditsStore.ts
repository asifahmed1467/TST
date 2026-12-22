// Admin edits to the squad (loaded once at startup, refreshed after an admin saves).
import { create } from 'zustand';
import type { PlayerEdit } from '@/data/playerMerge';

interface S { edits: PlayerEdit[]; version: number; load: () => Promise<void> }
export const usePlayerEditsStore = create<S>((set, get) => ({
  edits: [], version: 0,
  load: async () => {
    try {
      const r = await fetch('/api/players');
      if (!r.ok) return;
      const { edits } = (await r.json()) as { edits: PlayerEdit[] };
      // Only re-render the app if something actually differs.
      if (JSON.stringify(edits) !== JSON.stringify(get().edits)) set((s) => ({ edits, version: s.version + 1 }));
    } catch { /* offline or no DB: the built-in roster is used */ }
  },
}));

/** Subscribe to roster edits: components that memoise getAllPlayers() list this as a dependency. */
export const usePlayersVersion = () => usePlayerEditsStore((s) => s.version);
