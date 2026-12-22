// Scroll-driven 3D aura backdrop for a tall section: sticky stage whose rings rotate/tilt/scale with scroll progress.
import { useRef, type ReactNode } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const RINGS = [
  { size: 90, color: 'var(--aura-1)', spin: 1, tilt: 70 },
  { size: 68, color: 'var(--aura-2)', spin: -1.4, tilt: 62 },
  { size: 46, color: 'var(--legend)', spin: 2, tilt: 74 },
  { size: 26, color: 'var(--aura-3)', spin: -2.6, tilt: 58 },
];

export function ScrollAuraBackdrop({ children, tone = 'var(--aura-1)' }: { children: ReactNode; tone?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const p = useSpring(scrollYProgress, { stiffness: 70, damping: 20 });
  const scale = useTransform(p, [0, 0.5, 1], [0.7, 1.15, 0.8]);
  const lift = useTransform(p, [0, 1], ['10%', '-10%']);
  const spin = useTransform(p, [0, 1], [0, 540]);
  const spinBack = useTransform(spin, (v) => -v * 1.4);
  const glow = useTransform(p, [0, 0.5, 1], [0.15, 0.6, 0.15]);

  return (
    <div ref={ref} className="relative">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="sticky top-0 grid h-[100dvh] place-items-center overflow-hidden" style={{ perspective: 1000 }}>
          <motion.div style={{ opacity: glow, background: `radial-gradient(closest-side, color-mix(in srgb, ${tone} 40%, transparent), transparent 70%)`, y: lift }}
            className="absolute h-[110vmin] w-[110vmin]" />
          <motion.div style={{ scale, y: lift, transformStyle: 'preserve-3d' }} className="relative h-[90vmin] w-[90vmin]">
            {RINGS.map((r, i) => (
              <motion.span key={i} className="absolute inset-0 m-auto rounded-full border"
                style={{ width: `${r.size}%`, height: `${r.size}%`, borderColor: r.color, borderWidth: i % 2 ? 1 : 2, opacity: 0.5, rotateX: r.tilt, rotateZ: reduced ? 0 : r.spin > 0 ? spin : spinBack, boxShadow: `0 0 40px ${r.color}` }} />
            ))}
          </motion.div>
        </div>
      </div>
      {children}
    </div>
  );
}

export default ScrollAuraBackdrop;
