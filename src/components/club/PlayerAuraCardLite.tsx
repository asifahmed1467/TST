// Phone/touch version of the squad card: identical look, but no JS runs per frame (see aura-lite.css).
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { PlayerPhoto } from '@/components/ui/PlayerPhoto';
import { winRate, type Line } from '@/data/community';
import { playerBio } from '@/data/bios';
import type { Player } from '@/types/player';
import '@/styles/aura-lite.css';

interface Props { player: Player; line: Line; rank: number; tone: string }

export function PlayerAuraCardLite({ player, line, rank, tone }: Props) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('is-in'); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const rate = winRate(line);
  const bio = playerBio(player);
  const t = Math.max(1, line.wins + line.draws + line.losses);
  return (
    <li ref={ref} className="plc">
      <Link to={`/player/${player.slug}`} aria-label={`${player.name} — ${line.played} matches, ${rate}% win rate`}
        className="plc__card relative block overflow-hidden rounded-2xl border border-white/10 bg-void-2" style={{ ['--c' as string]: tone }}>
        <span aria-hidden className="plc__edge pointer-events-none absolute inset-0 z-20 rounded-2xl" style={{ boxShadow: `inset 0 0 0 1.5px ${tone}, 0 0 36px -8px ${tone}` }} />
        <div className="relative aspect-[4/5] overflow-hidden">
          <div className="plc__photo absolute inset-0"><PlayerPhoto player={player} className="h-full w-full object-cover object-top" /></div>
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-void via-void/25 to-transparent" />
          <span aria-hidden className="plc__sweep" />
          <span className="absolute left-2 top-2 rounded-md bg-black/70 px-2 py-0.5 font-mono text-xs font-bold text-text-hi">#{rank}</span>
          <span className="absolute right-2 top-2 rounded-md px-2 py-0.5 font-mono text-xs font-bold text-void" style={{ background: tone }}>{rate}%</span>
          <div className="absolute inset-x-0 bottom-0 p-3">
            <p className="truncate font-display text-base font-black leading-tight text-text-hi">{player.name}</p>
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
          <div className="plc__bar mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10" role="img" aria-label={`${line.wins} wins, ${line.draws} draws, ${line.losses} losses`}>
            <div className="flex h-full w-full">
              <span style={{ width: `${(line.wins / t) * 100}%`, background: 'var(--aura-2)' }} />
              <span style={{ width: `${(line.draws / t) * 100}%`, background: 'var(--legend)' }} />
              <span style={{ width: `${(line.losses / t) * 100}%`, background: 'var(--aura-3)' }} />
            </div>
          </div>
          <p className="mt-3 line-clamp-4 text-[13px] leading-snug text-text-mid">{bio.text}</p>
        </div>
      </Link>
    </li>
  );
}

export default PlayerAuraCardLite;
