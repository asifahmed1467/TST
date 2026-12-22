// Club wordmark lockup: crest + gaming-aura wordmark (Unbounded, violet-cyan-magenta shimmer,
// glitch on hover). Names always come from club.config (never hard-coded).
import type { CSSProperties } from 'react';
import { club } from '@/config/club.config';

interface ClubWordmarkProps {
  /** 'short' = shortName (TST), 'full' = club name. */
  text?: 'short' | 'full';
  crest?: boolean;
  /** Crest height in px. */
  crestSize?: number;
  className?: string;
  wordClassName?: string;
  style?: CSSProperties;
}

export function ClubWordmark({ text = 'short', crest = true, crestSize = 32, className = '', wordClassName = '', style }: ClubWordmarkProps) {
  const label = text === 'short' ? club.shortName : club.name;
  return (
    <span className={`wm-lockup wm-host ${className}`} style={style}>
      {crest ? (
        <img
          src={club.crest}
          alt=""
          width={Math.round(crestSize * 0.875)}
          height={crestSize}
          className="w-auto shrink-0"
          style={{ height: crestSize, filter: 'drop-shadow(0 0 8px color-mix(in srgb, var(--aura-1) 70%, transparent))' }}
        />
      ) : null}
      <span className={`wm ${wordClassName}`} data-text={label} aria-hidden="true">{label}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

export default ClubWordmark;
