import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { Lightbox } from '@/components/ui/Lightbox';
import { memoryPhotos } from '@/memories/photos';
import { club } from '@/config/club.config';

export default function Memories() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <main id="main" className="relative min-h-[100dvh] overflow-x-clip px-5 pb-28 pt-28 md:px-10 md:pt-36">
      <Helmet><title>{`Memories — ${club.name}`}</title></Helmet>
      <p className="font-mono text-xs uppercase tracking-[0.3em] text-[color:var(--aura-2)]">Memories</p>
      <h1 className="mt-2 font-display text-4xl font-black uppercase leading-none text-text-hi md:text-6xl">Squad gallery</h1>
      <p className="mt-3 max-w-xl text-base text-text-mid">Match days, late walks and the people behind the shirt. Tap a photo to see it full screen, swipe to move on.</p>
      <ul className="mt-8 columns-2 gap-3 md:columns-3 md:gap-5" style={{ perspective: 1000 }}>
        {memoryPhotos.map((p, i) => (
          <motion.li
            key={p.id} className="mb-3 break-inside-avoid md:mb-5"
            initial={{ opacity: 0, y: 36, rotateX: 14, scale: 0.94 }} whileInView={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.6, delay: (i % 2) * 0.08, ease: [0.22, 1, 0.36, 1] }}
          >
            <button type="button" onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1}`} className="block w-full overflow-hidden rounded-2xl border border-white/15 shadow-[0_0_24px_rgba(124,58,237,0.22)] active:scale-[0.98]">
              <img src={p.src} alt={p.alt} loading="lazy" decoding="async" width={p.width} height={p.height} className="h-auto w-full" />
            </button>
          </motion.li>
        ))}
      </ul>
      <Lightbox photos={memoryPhotos} index={open} onClose={() => setOpen(null)} onChange={setOpen} />
    </main>
  );
}
