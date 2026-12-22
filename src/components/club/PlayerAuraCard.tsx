// Squad player card: pointer-tilt 3D, spinning aura halo, orbit rings + embers behind the photo, always-visible stats + bio.
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { WdlBar } from '@/components/club/ClubBits';
import { PlayerPhoto } from '@/components/ui/PlayerPhoto';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { winRate, type Line } from '@/data/community';
import { playerBio } from '@/data/bios';
import type { Player } from '@/types/player';
import '@/styles/aura-card.css';

interface Props { player: Player; line: Line; rank: number; tone: string; index: number }

export function PlayerAuraCard({ player, line, rank, tone, index }: Props) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLAnchorElement>(null);
  const mx = useMotionValue(0.5), my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [10, -10]), { stiffness: 160, damping: 18 });
  const ry = useSpring(useTransform(mx, [0, 1], [-12, 12]), { stiffness: 160, damping: 18 });
  const px = useTransform(mx, [0, 1], [-10, 10]);
  const glare = useTransform([mx, my], ([x, y]) => `radial-gradient(260px circle at ${Number(x) * 100}% ${Number(y) * 100}%, rgba(255,255,255,.55), transparent 60%)`);
  const [live, setLive] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced || !window.matchMedia('(pointer: coarse)').matches) return;
    // On touch screens the card crossing the middle band of the viewport becomes "live" (animations run only there).
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { rootMargin: '-38% 0px -38% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [reduced]);
  const rate = winRate(line);
  const bio = playerBio(player);

  const move = (e: PointerEvent) => {
    if (reduced || e.pointerType !== 'mouse') return;
    const b = ref.current!.getBoundingClientRect();
    mx.set((e.clientX - b.left) / b.width); my.set((e.clientY - b.top) / b.height);
  };
  const leave = () => { mx.set(0.5); my.set(0.5); };

  return (
    <motion.li
      initial={reduced ? false : { opacity: 0, y: 60, rotateX: -18, scale: 0.94 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
      transition={{ type: 'spring', stiffness: 110, damping: 16, delay: (index % 5) * 0.06 }}
      style={{ perspective: 1000 }}
    >
      <motion.div style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}>
        <Link ref={ref} to={`/player/${player.slug}`} onPointerMove={move} onPointerLeave={leave}
          aria-label={`${player.name} — ${line.played} matches, ${rate}% win rate`}
          className={`pac block${live ? ' pac--live' : ''}`} style={{ ['--c' as string]: tone }}>
          <span aria-hidden className="pac__halo" />
          <div className="pac__body">
            <div className="relative aspect-[4/5] overflow-hidden">
              <div aria-hidden className="pac__rings"><span className="pac__ring" /><span className="pac__ring" />
                {[12, 34, 58, 78].map((l, i) => <span key={l} className="pac__ember" style={{ left: `${l}%`, animationDelay: `${i * 1.1}s`, ['--dx' as string]: `${i % 2 ? -14 : 14}px` }} />)}
              </div>
              <motion.div style={{ x: px, translateZ: 30 }} className="absolute inset-0">
                <PlayerPhoto player={player} className="h-full w-full scale-[1.06] object-cover object-top" />
              </motion.div>
              <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-void via-void/25 to-transparent" />
              <motion.div aria-hidden className="pac__glare" style={{ background: glare }} />
              <span className="absolute left-2 top-2 rounded-md bg-black/70 px-2 py-0.5 font-mono text-xs font-bold text-text-hi backdrop-blur" style={{ transform: 'translateZ(50px)' }}>#{rank}</span>
              <span className="absolute right-2 top-2 rounded-md px-2 py-0.5 font-mono text-xs font-bold text-void" style={{ background: tone, transform: 'translateZ(50px)' }}>{rate}%</span>
              <div className="absolute inset-x-0 bottom-0 p-3" style={{ transform: 'translateZ(40px)' }}>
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
                  <div key={k}><dt className="text-[10px] text-text-mid">{k}</dt><dd className="text-lg font-bold leading-tight" style={{ color: c }}>{v}</dd></div>
                ))}
              </dl>
              <WdlBar w={line.wins} d={line.draws} l={line.losses} className="mt-2.5 !h-1.5" />
              <p className="mt-3 line-clamp-4 text-[13px] leading-snug text-text-mid">{bio.text}</p>
            </div>
          </div>
        </Link>
      </motion.div>
    </motion.li>
  );
}

export default PlayerAuraCard;
