// Shared news state: the ticker and /news page read the same posts (one poll, not two).
import { create } from 'zustand';
import { fetchNews, type NewsPost } from '@/lib/news';

interface NewsState {
  posts: NewsPost[] | null;
  load: () => Promise<void>;
  add: (p: NewsPost) => void;
}

export const useNewsStore = create<NewsState>((set) => ({
  posts: null,
  load: async () => {
    try { set({ posts: await fetchNews() }); } catch { set((s) => ({ posts: s.posts ?? [] })); }
  },
  add: (p) => set((s) => ({ posts: [p, ...(s.posts ?? []).filter((x) => x.id !== p.id)] })),
}));

let timer: ReturnType<typeof setInterval> | undefined;
let users = 0;
/** Ref-counted polling (every 20s while at least one consumer is mounted). */
export function startNewsPolling(): () => void {
  if (users++ === 0) { void useNewsStore.getState().load(); timer = setInterval(() => void useNewsStore.getState().load(), 20000); }
  return () => { if (--users === 0 && timer) { clearInterval(timer); timer = undefined; } };
}
