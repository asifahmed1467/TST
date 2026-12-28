// Full-page 3D "Aura Throne" background for squad + player pages (replaces the global tunnel on those routes).
// Scroll: beam brightens, the arena floor tilts/slides, shards drift at different depths. Pointer: shards parallax.
import { useEffect, useMemo } from 'react';
import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import '@/styles/aura-stage.css';

const KEYS = ['var(--c)', 'var(--aura-2)', 'var(--legend)', 'var(--aura-3)'];

function Shard({ i, px, py, scrollY }: { i: number; px: ReturnType<typeof useMotionValue<number>>; py: ReturnType<typeof useMotionValue<number>>; scrollY: ReturnType<typeof useSpring> }) {
  const depth = 0.4 + ((i * 37) % 10) / 10; // 0.4–1.3
  const x = useTransform(px, (v) => v * 40 * depth);
  const y = useTransform([py, scrollY] as const, ([v, s]: number[]) => v * 30 * depth - s * 260 * depth);
  const size = 14 + ((i * 53) % 34);
  return (
    <motion.div style={{ x, y, position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }}>
      <span className="as__shard" style={{ ['--s' as string]: `${size}px`, ['--x' as string]: `${(i * 29 + 7) % 94}%`, ['--y' as string]: `${(i * 47 + 11) % 86}%`, ['--k' as string]: KEYS[i % KEYS.length], ['--d' as string]: `${14 + (i % 7) * 4}s`, ['--dl' as string]: `${-(i * 1.7)}s`, filter: depth < 0.7 ? 'blur(1.5px)' : undefined }} />
    </motion.div>
  );
}

const isTouch = () => typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);

/** Phones: pure CSS, no framer values, no big rotated plane. One slow compositor-only pulse. */
function AuraStageLite({ tone }: { tone: string }) {
  return (
    <div aria-hidden className="as as--lite" style={{ ['--c' as string]: tone }}>
      <span className="as__beam" />
      <span className="as__glow" />
      <span className="as__lring" /><span className="as__lring as__lring--b" />
    </div>
  );
}

export function AuraStage({ tone = 'var(--aura-1)' }: { tone?: string }) {
  const touch = useMemo(isTouch, []);
  return touch ? <AuraStageLite tone={tone} /> : <AuraStageFull tone={tone} />;
}

function AuraStageFull({ tone }: { tone: string }) {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const sp = useSpring(scrollYProgress, { stiffness: 60, damping: 18, mass: 0.6 });
  const px = useMotionValue(0), py = useMotionValue(0);
  const beamOpacity = useTransform(sp, [0, 0.35, 1], [0.7, 1, 0.55]);
  const beamScaleX = useTransform(sp, [0, 0.5, 1], [0.8, 1.3, 0.9]);
  const floorTilt = useTransform(sp, [0, 1], [74, 62]);
  const floorY = useTransform(sp, [0, 1], ['0%', '14%']);
  useEffect(() => {
    if (reduced || window.matchMedia('(pointer: coarse)').matches) return;
    const h = (e: PointerEvent) => { px.set(e.clientX / window.innerWidth - 0.5); py.set(e.clientY / window.innerHeight - 0.5); };
    window.addEventListener('pointermove', h, { passive: true });
    return () => window.removeEventListener('pointermove', h);
  }, [reduced, px, py]);
  const shards = useMemo(() => Array.from({ length: reducedCount() }, (_, i) => i), []);

  return (
    <div aria-hidden className="as" style={{ ['--c' as string]: tone }}>
      <motion.div className="as__beam" style={{ opacity: beamOpacity, scaleX: beamScaleX }} />
      <motion.div className="as__beam as__beam--core" style={{ opacity: beamOpacity }} />
      <motion.div className="as__stage" style={{ y: floorY }}>
        <motion.div className="as__floor" style={{ rotateX: floorTilt }}>
          <span className="as__spokes" />
          <span className="as__ring" /><span className="as__ring" /><span className="as__ring" /><span className="as__ring" />
        </motion.div>
      </motion.div>
      <div className="as__shards">
        {shards.map((i) => <Shard key={i} i={i} px={px} py={py} scrollY={sp} />)}
      </div>
    </div>
  );
}

function reducedCount() { return 16; }

export default AuraStage;
