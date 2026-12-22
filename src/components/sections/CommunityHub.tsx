// Home: three 3D-tilting "arena" cards — Overall (both communities) · COBEG · eFOB.
import { useRef, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { Counter } from '@/components/ui/Counter';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useSubmitted } from '@/store/useSubmittedStore';
import { cobegClub, efobClub, overallClub, winRate, type Line } from '@/data/community';

function TiltCard({ title, tag, line, tone, big }: { title: string; tag: string; line: Line; tone: string; big?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0), my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [12, -12]), { stiffness: 140, damping: 16 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-14, 14]), { stiffness: 140, damping: 16 });
  const glow = useTransform([mx, my], ([x, y]) => `radial-gradient(420px circle at ${(Number(x) + 0.5) * 100}% ${(Number(y) + 0.5) * 100}%, ${tone}33, transparent 60%)`);
  const move = (e: PointerEvent) => {
    const b = ref.current!.getBoundingClientRect();
    mx.set((e.clientX - b.left) / b.width - 0.5); my.set((e.clientY - b.top) / b.height - 0.5);
  };
  const reset = () => { mx.set(0); my.set(0); };
  return (
    <div style={{ perspective: 1100 }} className={big ? 'md:col-span-2' : ''}>
      <motion.div
        ref={ref} onPointerMove={move} onPointerLeave={reset}
        style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d', boxShadow: `0 30px 80px -30px ${tone}` }}
        className="glass relative h-full overflow-hidden p-6 md:p-8"
      >
        <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: glow }} />
        <div style={{ transform: 'translateZ(50px)' }} className="relative">
          <p className="font-mono text-xs uppercase tracking-[0.2em]" style={{ color: tone }}>{tag}</p>
          <h3 className="mt-1 font-display text-3xl font-black uppercase text-text-hi md:text-4xl">{title}</h3>
          <div className={`mt-6 grid gap-4 ${big ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
            <Counter value={line.played} label="Matches" />
            <Counter value={line.wins} label="Wins" />
            <Counter value={line.losses} label="Losses" />
            {big ? <Counter value={Math.round(winRate(line))} suffix="%" label="Win rate" /> : null}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export function CommunityHub() {
  const { club: overall } = useSubmitted(overallClub);
  return (
    <section id="community" aria-labelledby="community-title" className="relative px-5 py-20 md:px-10 md:py-28">
      <Reveal className="mx-auto max-w-6xl">
        <SectionHeading id="community-title" eyebrow="Two communities" title="One club. Every arena." lead="COBEG and eFOB tracked separately — and combined." />
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <TiltCard big title="Overall" tag="COBEG + eFOB" line={overall} tone="#FFF0A8" />
          <TiltCard title="COBEG" tag="Community 1" line={cobegClub} tone="#FFB703" />
          <TiltCard title="eFOB" tag="Community 2" line={efobClub} tone="#2FD8FF" />
        </div>
        <Link to="/community" className="mt-8 inline-flex min-h-11 items-center font-display text-sm font-bold uppercase tracking-wider text-text-hi underline decoration-aura-1 underline-offset-4">
          Per-player community stats
        </Link>
      </Reveal>
    </section>
  );
}

export default CommunityHub;
