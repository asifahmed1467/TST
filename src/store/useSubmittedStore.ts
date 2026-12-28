// Shared screenshot-submitted matches (Overall stats read from here). Polls while a consumer is mounted.
import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { addLines, fetchSubmitted, totalsFrom, type SubmittedMatch } from '@/lib/stats';
import type { Line } from '@/data/community';

interface S { matches: SubmittedMatch[]; loaded: boolean; load: () => Promise<void>; add: (m: SubmittedMatch) => void }
export const useSubmittedStore = create<S>((set) => ({
  matches: [], loaded: false,
  load: async () => { try { set({ matches: await fetchSubmitted(), loaded: true }); } catch { set({ loaded: true }); } },
  add: (m) => set((s) => ({ matches: [m, ...s.matches.filter((x) => x.id !== m.id)] })),
}));

let users = 0; let timer: ReturnType<typeof setInterval> | undefined;
function start() {
  if (users++ === 0) { void useSubmittedStore.getState().load(); timer = setInterval(() => void useSubmittedStore.getState().load(), 60000); }
  return () => { if (--users === 0 && timer) { clearInterval(timer); timer = undefined; } };
}

/** Adds the player-submitted matches on top of the scraped COBEG+eFOB totals. */
export function useSubmitted(baseClub?: Line) {
  useEffect(() => start(), []);
  const matches = useSubmittedStore((s) => s.matches);
  return useMemo(() => {
    const t = totalsFrom(matches);
    return { matches, club: baseClub ? addLines(baseClub, t.club) : t.club, extra: t.club, bySlug: t.bySlug };
  }, [matches, baseClub]);
}
