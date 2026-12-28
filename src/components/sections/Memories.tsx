import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Lightbox } from '@/components/ui/Lightbox';
import { memoryPhotos } from '@/memories/photos';

/** Home teaser: swipeable strip of squad photos. Cards fly in with depth, images drift slowly (Ken Burns). */
export function Memories() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section aria-labelledby="memories-title" className="relative py-16 md:py-24">
      <div className="px-5 md:px-10">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--aura-2)]">Memories</p>
        <h2 id="memories-title" className="mt-2 font-display text-3xl font-black uppercase leading-tight text-text-hi md:text-5xl">Moments we kept</h2>
      </div>
      <ul className="mem-strip mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 md:px-10" style={{ perspective: 900, scrollbarWidth: 'none' }}>
        {memoryPhotos.map((p, i) => (
          <motion.li
            key={p.id}
            className="w-[78vw] max-w-sm shrink-0 snap-center md:w-80"
            initial={{ opacity: 0, y: 40, rotateY: -22, scale: 0.9 }}
            whileInView={{ opacity: 1, y: 0, rotateY: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.7, delay: Math.min(i, 3) * 0.08, ease: [0.22, 1, 0.36, 1] }}
          >
            <button type="button" onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1}`} className="mem-card group relative block aspect-[4/5] w-full overflow-hidden rounded-3xl border border-white/15 bg-black/40 shadow-[0_0_30px_rgba(124,58,237,0.25)] active:scale-[0.98]">
              <img src={p.src} alt={p.alt} loading="lazy" decoding="async" width={p.width} height={p.height} className="mem-img absolute inset-0 h-full w-full object-cover" style={{ animationDelay: `${i * -2.1}s` }} />
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/70 to-transparent" />
              <span className="absolute bottom-3 left-4 font-mono text-xs tracking-widest text-white/90">{String(i + 1).padStart(2, '0')}</span>
            </button>
          </motion.li>
        ))}
      </ul>
      <div className="mt-6 px-5 md:px-10">
        <Link to="/memories" className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-6 font-display text-sm font-bold uppercase tracking-[0.14em] text-white active:scale-95">See all memories →</Link>
      </div>
      <Lightbox photos={memoryPhotos} index={open} onClose={() => setOpen(null)} onChange={setOpen} />
    </section>
  );
}
