// Home "Aura charge": a CSS-3D orb of rotating gold/cyan rings that tilts toward the pointer and ramps up on scroll-in.
// Pure transforms (GPU composited); static under reduced motion.
import { useMemo, useRef } from 'react';
import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const RINGS = [
  { s: 1, c: 'var(--aura-1)', a: [0, 360], d: 14, tilt: 70 },
  { s: 0.82, c: 'var(--aura-2)', a: [360, 0], d: 18, tilt: 20 },
  { s: 0.64, c: 'var(--legend)', a: [0, 360], d: 11, tilt: 110 },
  { s: 0.46, c: 'var(--aura-3)', a: [360, 0], d: 9, tilt: 45 },
];

const isTouch = () => typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);

/** Phones: no framer values / scroll hooks / glows — two CSS-animated rings, compositor only. */
function AuraChargeLite() {
  return (
    <section aria-labelledby="charge-title" className="relative grid min-h-[70vh] place-items-center overflow-hidden px-5 py-20">
      <div aria-hidden className="absolute left-1/2 top-1/2 h-[80vmin] w-[80vmin] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: 'radial-gradient(closest-side, color-mix(in srgb, var(--aura-1) 34%, transparent), transparent 70%)' }} />
      <div aria-hidden className="relative h-[62vmin] w-[62vmin]" style={{ perspective: 700 }}>
        <span className="absolute inset-0 rounded-full border-2 [animation:charge-a_12s_linear_infinite]" style={{ borderColor: 'var(--aura-1)' }} />
        <span className="absolute inset-[16%] rounded-full border-2 [animation:charge-b_9s_linear_infinite]" style={{ borderColor: 'var(--aura-2)' }} />
        <span className="absolute inset-[38%] rounded-full" style={{ background: 'radial-gradient(circle, #fff, var(--aura-1) 55%, transparent 72%)', animation: 'charge-core 2.4s ease-in-out infinite' }} />
      </div>
      <div className="absolute inset-x-0 bottom-10 text-center">
        <h2 id="charge-title" className="eyebrow">Aura level</h2>
        <p className="mt-2 font-display text-5xl font-black"><span className="aura-headline" data-text="+9999">+9999</span></p>
      </div>
    </section>
  );
}

export function AuraCharge() {
  return useMemo(isTouch, []) ? <AuraChargeLite /> : <AuraChargeFull />;
}

function AuraChargeFull() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const mx = useMotionValue(0), my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [18, -18]), { stiffness: 80, damping: 14 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-24, 24]), { stiffness: 80, damping: 14 });
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [0.6, 1.08, 0.7]);
  const glow = useTransform(scrollYProgress, [0.2, 0.5, 0.8], [0.25, 1, 0.25]);

  return (
    <section ref={ref} aria-labelledby="charge-title" className="relative grid min-h-[90vh] place-items-center overflow-hidden px-5 py-24"
      onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); mx.set((e.clientX - b.left) / b.width - 0.5); my.set((e.clientY - b.top) / b.height - 0.5); }}>
      <motion.div aria-hidden style={{ opacity: glow, background: 'radial-gradient(closest-side, color-mix(in srgb, var(--aura-1) 38%, transparent), transparent 70%)' }}
        className="absolute left-1/2 top-1/2 h-[90vmin] w-[90vmin] -translate-x-1/2 -translate-y-1/2" />
      <motion.div aria-hidden style={{ rotateX: rx, rotateY: ry, scale, transformStyle: 'preserve-3d', perspective: 900 }} className="relative h-[min(70vmin,520px)] w-[min(70vmin,520px)]">
        {RINGS.map((r, i) => (
          <motion.div key={i} className="absolute inset-0 m-auto rounded-full border-2"
            style={{ width: `${r.s * 100}%`, height: `${r.s * 100}%`, borderColor: r.c, boxShadow: `0 0 30px ${r.c}, inset 0 0 30px ${r.c}`, rotateX: r.tilt, transformStyle: 'preserve-3d' }}
            animate={reduced ? undefined : { rotateZ: r.a, rotateY: [0, 25, 0, -25, 0] }}
            transition={{ rotateZ: { duration: r.d, repeat: Infinity, ease: 'linear' }, rotateY: { duration: r.d * 0.8, repeat: Infinity, ease: 'easeInOut' } }} />
        ))}
        <motion.div className="absolute inset-0 m-auto h-[22%] w-[22%] rounded-full" style={{ background: 'radial-gradient(circle, #fff, var(--aura-1) 55%, transparent 72%)', filter: 'blur(2px)', translateZ: 40 }}
          animate={reduced ? undefined : { scale: [1, 1.35, 1] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} />
      </motion.div>
      <div className="absolute inset-x-0 bottom-16 text-center">
        <h2 id="charge-title" className="eyebrow">Aura level</h2>
        <p className="mt-2 font-display text-5xl font-black md:text-7xl"><span className="aura-headline" data-text="+9999">+9999</span></p>
      </div>
    </section>
  );
}

export default AuraCharge;
