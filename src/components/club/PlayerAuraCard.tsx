// Squad player card — scroll-driven 3D. As the card travels through the viewport it rotates in like a wheel,
// levels out + scales up in the middle (edge light, light sweep, count-up stats), then tilts away.
// Only transform/opacity are animated (compositor friendly). Reduced motion: static card.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { animate, motion, useInView, useMotionValue, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion';
import { PlayerPhoto } from '@/components/ui/PlayerPhoto';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { winRate, type Line } from '@/data/community';
import { playerBio } from '@/data/bios';
import type { Player } from '@/types/player';

interface Props { player: Player; line: Line; rank: number; tone: string; index: number }

function CountUp({ value, run, reduced, color }: { value: number; run: boolean; reduced: boolean; color: string }) {
  const mv = useMotionValue(reduced ? value : 0);
  const text = useTransform(mv, (v) => Math.round(v).toString());
  useEffect(() => {
    if (reduced) { mv.set(value); return; }
    if (run) { const c = animate(mv, value, { duration: 1.3, ease: [0.22, 1, 0.36, 1] }); return () => c.stop(); }
  }, [run, value, reduced, mv]);
  return <motion.dd className="text-lg font-bold leading-tight" style={{ color }}>{text}</motion.dd>;
}

function Bar({ line, run }: { line: Line; run: boolean }) {
  const t = Math.max(1, line.wins + line.draws + line.losses);
  return (
    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10" role="img" aria-label={`${line.wins} wins, ${line.draws} draws, ${line.losses} losses`}>
      <motion.div className="flex h-full w-full origin-left" initial={{ scaleX: 0 }} animate={{ scaleX: run ? 1 : 0 }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}>
        <span style={{ width: `${(line.wins / t) * 100}%`, background: 'var(--aura-2)' }} />
        <span style={{ width: `${(line.draws / t) * 100}%`, background: 'var(--legend)' }} />
        <span style={{ width: `${(line.losses / t) * 100}%`, background: 'var(--aura-3)' }} />
      </motion.div>
    </div>
  );
}

function useCardScroll(ref: React.RefObject<HTMLElement>, index: number, reduced: boolean) {
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const p: MotionValue<number> = useSpring(scrollYProgress, { stiffness: 140, damping: 26, mass: 0.4 });
  const k = [0, 0.2, 0.42, 0.7, 1];
  const rotateX = useTransform(p, k, reduced ? [0, 0, 0, 0, 0] : [52, 8, 0, -4, -34]);
  const scale = useTransform(p, k, reduced ? [1, 1, 1, 1, 1] : [0.84, 0.98, 1.03, 0.97, 0.84]);
  const z = useTransform(p, k, reduced ? [0, 0, 0, 0, 0] : [-200, -20, 60, -30, -200]);
  const drift = index % 2 ? 46 : -28;
  const y = useTransform(p, [0, 1], reduced ? [0, 0] : [drift, -drift]);
  const opacity = useTransform(p, [0, 0.07, 0.85, 1], reduced ? [1, 1, 1, 1] : [0.12, 1, 1, 0.3]);
  const photoY = useTransform(p, [0, 1], reduced ? ['0%', '0%'] : ['-9%', '9%']);
  const photoScale = useTransform(p, [0, 0.5, 1], reduced ? [1.06, 1.06, 1.06] : [1.25, 1.1, 1.25]);
  const edge = useTransform(p, [0.14, 0.42, 0.72], reduced ? [0, 0, 0] : [0, 1, 0]);
  const sweepX = useTransform(p, [0.18, 0.7], reduced ? ['-120%', '-120%'] : ['-130%', '130%']);
  return { rotateX, scale, z, y, opacity, photoY, photoScale, edge, sweepX };
}

export function PlayerAuraCard({ player, line, rank, tone, index }: Props) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLLIElement>(null);
  const m = useCardScroll(ref, index, reduced);
  const inView = useInView(ref, { amount: 0.35, once: true });
  const [hover, setHover] = useState(false);
  const rate = winRate(line);
  const bio = playerBio(player);

  return (
    <motion.li ref={ref} style={{ rotateX: m.rotateX, scale: m.scale, translateZ: m.z, y: m.y, opacity: m.opacity, transformPerspective: 1100, transformOrigin: '50% 60%' }} className="will-change-transform">
      <Link to={`/player/${player.slug}`} aria-label={`${player.name} — ${line.played} matches, ${rate}% win rate`}
        onPointerEnter={(e) => setHover(e.pointerType === 'mouse')} onPointerLeave={() => setHover(false)}
        className="group relative block overflow-hidden rounded-2xl border border-white/10 bg-void-2/85 transition-transform duration-500 [transition-timing-function:cubic-bezier(.22,1,.36,1)] hover:-translate-y-2"
        style={{ ['--c' as string]: tone }}>
        <motion.span aria-hidden className="pointer-events-none absolute inset-0 z-20 rounded-2xl" style={{ opacity: m.edge, boxShadow: `inset 0 0 0 1.5px ${tone}, 0 0 48px -6px ${tone}` }} />
        <div className="relative aspect-[4/5] overflow-hidden">
          <motion.div style={{ y: m.photoY, scale: m.photoScale }} className="absolute inset-0">
            <PlayerPhoto player={player} className="h-full w-full object-cover object-top" />
          </motion.div>
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-void via-void/25 to-transparent" />
          <motion.span aria-hidden className="pointer-events-none absolute inset-y-0 -left-1/2 w-[70%] -skew-x-12 z-10"
            style={{ x: m.sweepX, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,.28), transparent)', opacity: hover ? 0.9 : 0.7 }} />
          <span className="absolute left-2 top-2 rounded-md bg-black/70 px-2 py-0.5 font-mono text-xs font-bold text-text-hi backdrop-blur">#{rank}</span>
          <span className="absolute right-2 top-2 rounded-md px-2 py-0.5 font-mono text-xs font-bold text-void" style={{ background: tone }}>{rate}%</span>
          <div className="absolute inset-x-0 bottom-0 p-3">
            <p className="truncate font-display text-base font-black leading-tight text-text-hi" style={{ textShadow: '0 2px 12px #000' }}>{player.name}</p>
            <p className="mt-0.5 flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-text-mid">
              <span>{player.position} · #{player.jerseyNumber}</span>
              <span className="rounded px-1.5 py-px text-[10px] font-bold text-void" style={{ background: tone }}>{bio.label}</span>
            </p>
          </div>
        </div>
        <div className="p-3">
          <dl className="grid grid-cols-4 gap-1 text-center font-mono tabular-nums">
            {([['M', line.played, 'var(--text-hi)'], ['W', line.wins, 'var(--aura-2)'], ['D', line.draws, 'var(--legend)'], ['L', line.losses, 'var(--aura-3)']] as const).map(([k, v, c]) => (
              <div key={k}><dt className="text-[10px] text-text-mid">{k}</dt><CountUp value={v} run={inView} reduced={reduced} color={c} /></div>
            ))}
          </dl>
          <Bar line={line} run={inView || reduced} />
          <p className="mt-3 line-clamp-4 text-[13px] leading-snug text-text-mid">{bio.text}</p>
        </div>
      </Link>
    </motion.li>
  );
}

export default PlayerAuraCard;
