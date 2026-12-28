// Floating "BREAKING" capsule: rotates the latest pack-news headlines with a 3D flip. Hidden when there is no news.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { startNewsPolling, useNewsStore } from '@/store/useNewsStore';

export function BreakingNews() {
  const posts = useNewsStore((s) => s.posts);
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  const [closed, setClosed] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => startNewsPolling(), []);
  // Last 24h (up to 10); if it's a quiet day show the 5 newest so the bar is never empty.
  const all = posts ?? [];
  const recent = all.filter((p) => Date.now() - new Date(p.createdAt).getTime() < 86_400_000).slice(0, 10);
  const items = recent.length ? recent : all.slice(0, 5);
  useEffect(() => {
    if (items.length < 2 || paused || reduced) return;
    const t = setInterval(() => setI((n) => (n + 1) % items.length), 4500);
    return () => clearInterval(t);
  }, [items.length, paused, reduced]);

  if (closed || !items.length) return null;
  const cur = items[i % items.length];
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[4.6rem] z-40 flex justify-center px-2.5 sm:top-[4.9rem]">
    <motion.aside
      aria-label="Breaking news" initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.2, type: 'spring', stiffness: 120, damping: 16 }}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      className="glass pointer-events-auto flex w-full max-w-[640px] min-w-0 items-center gap-2 overflow-hidden py-1.5 pl-1.5 pr-1 sm:gap-3 sm:py-2 sm:pl-2"
      style={{ boxShadow: '0 0 40px -10px var(--aura-3), 0 0 60px -20px var(--aura-1)' }}
    >
      <span className="relative flex shrink-0 items-center gap-1.5 rounded-lg bg-aura-3 px-2.5 py-1.5 font-display text-[11px] font-black uppercase tracking-widest text-void">
        <span aria-hidden className="h-2 w-2 animate-ping rounded-full bg-void" />Breaking
      </span>
      <Link to="/news" className="relative block h-11 min-w-0 flex-1 overflow-hidden" style={{ perspective: 600 }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={cur.id} aria-live="polite"
            initial={{ rotateX: -80, opacity: 0, y: 12 }} animate={{ rotateX: 0, opacity: 1, y: 0 }} exit={{ rotateX: 80, opacity: 0, y: -12 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} style={{ transformOrigin: '50% 50%' }}
            className="flex h-11 items-center gap-3">
            {cur.image ? <img src={cur.image} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" /> : null}
            <span className="line-clamp-2 text-[13px] font-semibold leading-tight text-text-hi sm:truncate sm:text-sm">{cur.headline}</span>
          </motion.div>
        </AnimatePresence>
      </Link>
      <span className="hidden shrink-0 font-mono text-[11px] text-text-mid sm:inline">{(i % items.length) + 1}/{items.length}</span>
      <button type="button" onClick={() => setClosed(true)} aria-label="Dismiss news" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-text-mid hover:text-text-hi">✕</button>
    </motion.aside>
    </div>
  );
}

export default BreakingNews;
