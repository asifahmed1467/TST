// 2D CSS player card (§5.1): pointer-tilt (max 12deg), pointer-tracked holographic shine,
// tier aura from the §17.3 recipes (via --c), silhouette fallback. Links to /player/:slug.
import { useRef, type CSSProperties, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuraInteraction } from '@/motion';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { Player } from '@/types/player';
import { PlayerPhoto } from './PlayerPhoto';
import { VerifiedBadge } from './PlayerBadges';

const MAX_TILT = 12;

interface PlayerCard2DProps {
  player: Player;
  /** Eager-load the photo (above the fold). */
  priority?: boolean;
  /** Disable tilt/idle motion (e.g. very large grids). */
  still?: boolean;
  className?: string;
  style?: CSSProperties;
  'data-testid'?: string;
}

export function PlayerCard2D({ player, priority, still = false, className = '', style, ...rest }: PlayerCard2DProps) {
  const hostRef = useRef<HTMLAnchorElement>(null);
  const auraRef = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  // Idle Breathe on the aura layer, hover Charge, press Surge (§17.8).
  useAuraInteraction(hostRef, { inner: auraRef, idle: !still });

  const move = (e: PointerEvent<HTMLAnchorElement>) => {
    if (reduced || still || e.pointerType !== 'mouse') return;
    const el = hostRef.current;
    if (!el) return;
    el.dataset.tilt = '1';
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty('--ry', `${(px - 0.5) * 2 * MAX_TILT}deg`);
    el.style.setProperty('--rx', `${-(py - 0.5) * 2 * MAX_TILT}deg`);
    el.style.setProperty('--mx', `${px * 100}%`);
    el.style.setProperty('--my', `${py * 100}%`);
  };
  const reset = () => {
    const el = hostRef.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    window.setTimeout(() => { if (el.matches(':not(:hover)')) delete el.dataset.tilt; }, 400);
  };

  const cutout = Boolean(player.photoCutout && player.photo);
  const fallback = !player.photo;

  return (
    <Link
      ref={hostRef}
      to={`/player/${player.slug}`}
      data-tier={player.tier}
      data-cursor="VIEW"
      onPointerMove={move}
      onPointerLeave={reset}
      className={`pcard group ${className}`}
      style={style}
      aria-label={`${player.overall} ${player.position} ${player.name}, ${player.tier} tier. View profile`}
      {...rest}
    >
      <span ref={auraRef} aria-hidden className="pcard__aura" />
      <span className="pcard__tilt">
        {/* Photo stage: backdrop glow + ghost number sit BEHIND the photo; nothing is layered over the face. */}
        <span className="pcard__stage">
          <span aria-hidden className="pcard__num">{player.jerseyNumber}</span>
          <span className={`pcard__photo ${cutout ? 'pcard__photo--cutout' : ''} ${fallback ? 'pcard__photo--fallback' : ''}`}>
            <PlayerPhoto player={player} priority={priority} />
          </span>
          <span className="pcard__ovr" aria-hidden>
            <span className="font-mono text-lg font-bold leading-none text-text-hi">{player.overall}</span>
            <span className="mt-0.5 font-mono text-[0.58rem] font-semibold uppercase tracking-widest" style={{ color: 'color-mix(in srgb, var(--c) 70%, white)' }}>
              {player.position}
            </span>
          </span>
          {player.freeAgent ? <span className="pcard__tag" aria-hidden>Free agent</span> : null}
        </span>

        <span className="pcard__plate">
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1">
              <span className="block truncate font-display text-sm font-bold uppercase leading-tight text-text-hi md:text-base">{player.name}</span>
              <VerifiedBadge level={player.verified} compact />
            </span>
            <span className="mt-0.5 block truncate font-mono text-[0.68rem] uppercase tracking-[0.14em] text-text-mid">
              {player.role ?? player.gamertag ?? player.position}
            </span>
            {player.record ? (
              <span className="mt-0.5 block truncate font-mono text-[0.62rem] tabular-nums tracking-wide text-text-mid">
                {player.record.wins}-{player.record.draws}-{player.record.losses} · {Math.round(player.record.winRate)}%
              </span>
            ) : null}
          </span>
          <span aria-hidden className="font-mono text-base font-bold tabular-nums" style={{ color: 'color-mix(in srgb, var(--c) 75%, white)' }}>#{player.jerseyNumber}</span>
          <span aria-hidden className="pcard__shine" />
        </span>
        <span aria-hidden className="pcard__ring" />
      </span>
    </Link>
  );
}

export default PlayerCard2D;
