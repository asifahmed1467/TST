// Hexagon stat radar (SVG). Polygon scales out from the centre when scrolled into view (once).
import { useId } from 'react';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { dur } from '@/motion/tokens';
import { tierColorVar } from '@/data/selectors';
import type { PlayerStats, Tier } from '@/types/player';

const AXES: { key: keyof PlayerStats; label: string }[] = [
  { key: 'pace', label: 'PAC' },
  { key: 'shooting', label: 'SHO' },
  { key: 'passing', label: 'PAS' },
  { key: 'dribbling', label: 'DRI' },
  { key: 'defending', label: 'DEF' },
  { key: 'physical', label: 'PHY' },
];
const FULL: Record<keyof PlayerStats, string> = {
  pace: 'Pace', shooting: 'Shooting', passing: 'Passing', dribbling: 'Dribbling', defending: 'Defending', physical: 'Physical',
};

const C = 150;
const R = 96;
const point = (i: number, r: number): [number, number] => {
  const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
  return [C + Math.cos(a) * r, C + Math.sin(a) * r];
};
const poly = (rs: number[]) => rs.map((r, i) => point(i, r).join(',')).join(' ');

interface RadarChartProps {
  stats: PlayerStats;
  tier: Tier;
  className?: string;
  /** Name used in the accessible description. */
  label?: string;
}

export function RadarChart({ stats, tier, className = '', label = 'Player' }: RadarChartProps) {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  const reduced = useReducedMotion();
  const uid = useId();
  const color = tierColorVar(tier);
  const values = AXES.map((a) => Math.max(0, Math.min(100, stats[a.key])) / 100);
  const shown = inView || reduced;

  return (
    <div ref={ref} className={className} data-tier={tier}>
      <svg
        viewBox="0 0 300 300"
        role="img"
        aria-label={`${label} stats: ${AXES.map((a) => `${FULL[a.key]} ${stats[a.key]}`).join(', ')}`}
        className="h-auto w-full overflow-visible"
      >
        <defs>
          <radialGradient id={`${uid}-fill`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={color} stopOpacity="0.12" />
            <stop offset="100%" stopColor={color} stopOpacity="0.5" />
          </radialGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((k) => (
          <polygon key={k} points={poly(AXES.map(() => R * k))} fill="none" stroke="var(--glass-edge)" strokeWidth={k === 1 ? 1.25 : 1} />
        ))}
        {AXES.map((_, i) => {
          const [x, y] = point(i, R);
          return <line key={i} x1={C} y1={C} x2={x} y2={y} stroke="var(--glass-edge)" strokeWidth="1" />;
        })}

        <g
          style={{
            transformOrigin: `${C}px ${C}px`,
            transform: shown ? 'scale(1)' : 'scale(0)',
            opacity: shown ? 1 : 0,
            transition: reduced ? 'none' : `transform ${dur.reveal}s var(--ease-surge), opacity ${dur.ui}s var(--ease-aura)`,
          }}
        >
          <polygon
            points={poly(values.map((v) => v * R))}
            fill={`url(#${uid}-fill)`}
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
            style={{
              filter: `drop-shadow(0 0 6px color-mix(in srgb, ${color} 80%, transparent)) drop-shadow(0 0 22px color-mix(in srgb, ${color} 45%, transparent))`,
            }}
          />
          {values.map((v, i) => {
            const [x, y] = point(i, v * R);
            return <circle key={i} cx={x} cy={y} r="3.5" fill={color} style={{ filter: `drop-shadow(0 0 5px ${color})` }} />;
          })}
        </g>

        {AXES.map((a, i) => {
          const [x, y] = point(i, R + 26);
          return (
            <g key={a.key} aria-hidden="true">
              <text x={x} y={y - 3} textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="10" letterSpacing="1.5" fill="var(--text-mid)">
                {a.label}
              </text>
              <text x={x} y={y + 11} textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="13" fontWeight="700" fill="var(--text-hi)">
                {stats[a.key]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default RadarChart;
