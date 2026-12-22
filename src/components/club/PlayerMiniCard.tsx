// Compact squad tile: photo, name, position and the three numbers that matter. Pure CSS, no per-frame JS.
import { Link } from 'react-router-dom';
import { PlayerPhoto } from '@/components/ui/PlayerPhoto';
import { winRate, type Line } from '@/data/community';
import type { Player } from '@/types/player';

interface Props { player: Player; line: Line; rank: number; tone: string }

export function PlayerMiniCard({ player, line, rank, tone }: Props) {
  const rate = winRate(line);
  const t = Math.max(1, line.wins + line.draws + line.losses);
  return (
    <li>
      <Link
        to={`/player/${player.slug}`}
        aria-label={`${player.name}, ${player.position}: ${line.played} matches, ${rate}% win rate`}
        className="group relative block overflow-hidden rounded-2xl border border-white/10 bg-void-2 transition-transform duration-200 active:scale-[0.98] md:hover:-translate-y-1"
        style={{ boxShadow: `0 0 0 1px color-mix(in srgb, ${tone} 35%, transparent)` }}
      >
        <div className="relative aspect-square overflow-hidden">
          <PlayerPhoto player={player} className="h-full w-full object-cover object-top transition-transform duration-300 md:group-hover:scale-105" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-void via-void/10 to-transparent" />
          <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-text-hi">#{rank}</span>
          <span className="absolute right-1.5 top-1.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-void" style={{ background: tone }}>{player.position}</span>
          <p className="absolute inset-x-2 bottom-1.5 truncate font-display text-[13px] font-black leading-tight text-text-hi sm:text-sm">{player.name}</p>
        </div>
        <div className="px-2.5 pb-2.5 pt-2">
          <div className="flex items-baseline justify-between font-mono tabular-nums">
            <span className="text-xs text-text-mid"><b className="text-sm text-text-hi">{line.played}</b> M</span>
            <b className="text-sm" style={{ color: tone }}>{rate}%</b>
          </div>
          <div className="mt-1.5 flex h-1 w-full overflow-hidden rounded-full bg-white/10" role="img" aria-label={`${line.wins} wins, ${line.draws} draws, ${line.losses} losses`}>
            <span style={{ width: `${(line.wins / t) * 100}%`, background: 'var(--aura-2)' }} />
            <span style={{ width: `${(line.draws / t) * 100}%`, background: 'var(--legend)' }} />
            <span style={{ width: `${(line.losses / t) * 100}%`, background: 'var(--aura-3)' }} />
          </div>
        </div>
      </Link>
    </li>
  );
}

export default PlayerMiniCard;
