import { useCallback, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { MemoryPhoto } from '@/memories/photos';

interface Props { photos: MemoryPhoto[]; index: number | null; onClose: () => void; onChange: (i: number) => void }

/** Full-screen photo viewer: swipe or arrows to move, Esc / back button / tap the X to close. */
export function Lightbox({ photos, index, onClose, onChange }: Props) {
  const open = index !== null;
  const go = useCallback((d: number) => { if (index !== null) onChange((index + d + photos.length) % photos.length); }, [index, photos.length, onChange]);

  // The latest handlers live in refs so the effect below only runs when the viewer opens or closes.
  // (Before, every photo change re-ran it, which called history.back() and closed the viewer.)
  const goRef = useRef(go);
  const closeRef = useRef(onClose);
  goRef.current = go;
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    document.documentElement.classList.add('overlay-open');
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); if (e.key === 'ArrowRight') goRef.current(1); if (e.key === 'ArrowLeft') goRef.current(-1); };
    const pop = () => closeRef.current();
    history.pushState({ lightbox: true }, '');
    window.addEventListener('popstate', pop);
    document.addEventListener('keydown', key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.classList.remove('overlay-open');
      window.removeEventListener('popstate', pop);
      document.removeEventListener('keydown', key);
      document.body.style.overflow = prev;
      if (history.state?.lightbox) history.back();
    };
  }, [open]);

  const p = index !== null ? photos[index] : null;
  return (
    <AnimatePresence>
      {p && (
        <motion.div
          role="dialog" aria-modal="true" aria-label="Photo viewer"
          className="fixed inset-0 z-[200] flex flex-col bg-black/95"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
        >
          <div className="flex items-center justify-between px-5 pb-2 pt-[calc(var(--sat)+0.5rem)] text-sm text-white/80">
            <span className="font-mono tracking-widest">{String((index ?? 0) + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')}</span>
            <button type="button" onClick={onClose} aria-label="Close photo" className="grid h-12 w-12 place-items-center rounded-full border border-white/20 bg-white/10 text-2xl text-white active:scale-95">×</button>
          </div>
          <div className="relative flex flex-1 items-center justify-center overflow-hidden px-2">
            <AnimatePresence mode="wait">
              <motion.img
                key={p.id} src={p.src} alt={p.alt} width={p.width} height={p.height} draggable={false}
                className="max-h-full max-w-full select-none rounded-2xl object-contain shadow-[0_0_60px_rgba(124,58,237,0.35)]"
                initial={{ opacity: 0, scale: 0.92, rotateY: 14 }} animate={{ opacity: 1, scale: 1, rotateY: 0 }} exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.3 }}
                drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.5}
                onDragEnd={(_, i) => { if (i.offset.x < -70) go(1); else if (i.offset.x > 70) go(-1); }}
              />
            </AnimatePresence>
          </div>
          <div className="flex justify-center gap-4 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
            <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className="grid h-14 w-14 place-items-center rounded-full border border-white/20 bg-white/10 text-2xl text-white active:scale-95">‹</button>
            <button type="button" onClick={() => go(1)} aria-label="Next photo" className="grid h-14 w-14 place-items-center rounded-full border border-white/20 bg-white/10 text-2xl text-white active:scale-95">›</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
