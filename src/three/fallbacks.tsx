/**
 * Static, non-WebGL fallbacks for every 3D scene.
 *
 * THIS MODULE MUST NOT IMPORT three / @react-three/*  (nor anything that does, e.g. ./utils/cardTextures)
 * so UI code can `import { PortalFallback } from '@/three/fallbacks'` without dragging the 238 KB gz `three`
 * chunk into the entry bundle. Scene modules re-export their own fallback from here.
 *
 *   HeroFallback            hero aura gradient                                  (className)
 *   SquadRingFallback       CSS fan of tier-lit cards                           (players, activeIndex, className)
 *   SpotlightAuraFallback   CSS aura behind the photo                           (photo, tier, alt, className)
 *   PitchFallback           SVG portrait pitch; slots are real <button>s, so the board still works without WebGL
 *                           (formation, assignments, selectedSlot, onSlotClick, className)
 *   TacticsTeaserFallback   tilted SVG pitch + 11 pulsing dots (CSS animation, off under prefers-reduced-motion)
 *   TrophyFallback          glass shelf rows with SVG trophy glyphs             (trophies, className)
 *   TrophyTeaserFallback    glowing SVG cup on a pedestal                       (type, className)
 *   PortalFallback          concentric dashed rings + core glow                 (className)
 *
 * All colours come from CSS variables (theme.css / club.config), nothing is hard-coded.
 */
import type { CSSProperties } from 'react';
import { tierColor } from '@/motion/palette';
import type { Formation, FormationSlot } from '@/types/formation';
import type { Player, Tier } from '@/types/player';
import type { Trophy, TrophyType } from '@/types/trophy';

const SILHOUETTE = '/players/_silhouette.svg';
const mod = (a: number, n: number) => ((a % n) + n) % n;

// ------------------------------------------------------------------ Hero
export function HeroFallback({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none ${className}`}
      style={{
        background:
          'radial-gradient(circle at 50% 48%, color-mix(in srgb, var(--aura-1) 55%, transparent) 0%, color-mix(in srgb, var(--aura-2) 30%, transparent) 22%, transparent 48%),' +
          'radial-gradient(ellipse at 50% 100%, color-mix(in srgb, var(--aura-3) 18%, transparent), transparent 55%),' +
          'var(--void)',
      }}
    />
  );
}

// ------------------------------------------------------------------ Squad ring
export function SquadRingFallback({ players = [], activeIndex = 0, className = '' }: { players?: Player[]; activeIndex?: number; className?: string }) {
  const n = players.length;
  if (n === 0) return null;
  const span = Math.min(2, Math.floor((n - 1) / 2));
  const idxs: number[] = [];
  for (let o = -span; o <= span; o++) idxs.push(mod(activeIndex + o, n));
  return (
    <div aria-hidden="true" className={`pointer-events-none flex items-center justify-center gap-3 ${className}`} style={{ perspective: 900 }}>
      {idxs.map((pi, k) => {
        const o = k - span;
        const p = players[pi];
        const c = tierColor[p.tier];
        const act = o === 0;
        return (
          <div
            key={`${p.id}-${o}`}
            style={{
              width: act ? 'clamp(150px,22vw,260px)' : 'clamp(110px,15vw,180px)',
              aspectRatio: '2 / 3',
              borderRadius: 16,
              overflow: 'hidden',
              background: `linear-gradient(to bottom, color-mix(in srgb, ${c} 25%, var(--void-2)), var(--void))`,
              boxShadow: act
                ? `0 0 0 1px ${c}, 0 0 32px 0 color-mix(in srgb, ${c} 80%, transparent), 0 0 120px 10px color-mix(in srgb, ${c} 45%, transparent)`
                : `0 0 0 1px color-mix(in srgb, ${c} 40%, transparent), 0 0 24px -4px color-mix(in srgb, ${c} 60%, transparent)`,
              opacity: act ? 1 : 0.6,
              transform: `rotateY(${-o * 18}deg) scale(${act ? 1.05 : 0.85})`,
              position: 'relative',
            }}
          >
            <img src={p.photo ?? SILHOUETTE} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, var(--void), transparent 45%)' }} />
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 10, textAlign: 'center', color: 'var(--text-hi)', fontSize: 12, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase' }}>
              {p.name}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ Spotlight
export function SpotlightAuraFallback({ photo, tier = 'legend', alt = '', className = '' }: { photo?: string; tier?: Tier; alt?: string; className?: string }) {
  const c = tierColor[tier];
  return (
    <div role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true} className={`relative ${className}`} style={{ position: 'absolute', inset: 0 }}>
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse at 50% 52%, color-mix(in srgb, ${c} 55%, transparent) 0%, color-mix(in srgb, var(--aura-1) 30%, transparent) 32%, transparent 62%)`,
        }}
      />
      <img
        src={photo ?? SILHOUETTE}
        alt=""
        decoding="async"
        style={{
          position: 'absolute', inset: '8% 14%', width: '72%', height: '84%', objectFit: 'contain',
          filter: `drop-shadow(0 0 18px color-mix(in srgb, ${c} 80%, transparent)) drop-shadow(0 0 60px color-mix(in srgb, ${c} 45%, transparent))`,
          maskImage: 'linear-gradient(to bottom, #000 70%, transparent)',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 70%, transparent)',
        }}
      />
    </div>
  );
}

// ------------------------------------------------------------------ Pitch
const LINE = 'color-mix(in srgb, var(--aura-2) 80%, transparent)';

/** Pitch markings in a 68 x 105 viewBox (own goal at the bottom, y up = towards the opponent). */
function PitchLines({ strokeWidth = 0.45 }: { strokeWidth?: number }) {
  const s = { fill: 'none', stroke: LINE, strokeWidth, vectorEffect: 'non-scaling-stroke' as const };
  return (
    <g style={{ filter: 'drop-shadow(0 0 1.2px var(--aura-2))' }}>
      <rect x="1" y="1" width="66" height="103" {...s} />
      <line x1="1" y1="52.5" x2="67" y2="52.5" {...s} />
      <circle cx="34" cy="52.5" r="9.15" {...s} />
      <rect x="13.8" y="1" width="40.4" height="16.5" {...s} />
      <rect x="24.8" y="1" width="18.4" height="5.5" {...s} />
      <rect x="13.8" y="87.5" width="40.4" height="16.5" {...s} />
      <rect x="24.8" y="98.5" width="18.4" height="5.5" {...s} />
      <path d="M 26.7 17.5 A 9.15 9.15 0 0 0 41.3 17.5" {...s} />
      <path d="M 26.7 87.5 A 9.15 9.15 0 0 1 41.3 87.5" {...s} />
    </g>
  );
}

export interface PitchFallbackProps {
  formation?: Pick<Formation, 'slots'>;
  assignments?: (Player | undefined)[];
  selectedSlot?: number | null;
  onSlotClick?: (slotIndex: number) => void;
  className?: string;
}

/** Portrait SVG pitch. Slots are <button>s (keyboard + tap) so the tactics board stays usable without WebGL. */
export function PitchFallback({ formation, assignments = [], selectedSlot = null, onSlotClick, className = '' }: PitchFallbackProps) {
  const slots: FormationSlot[] = formation?.slots ?? [];
  return (
    <div className={`flex items-center justify-center ${className}`} style={{ background: 'radial-gradient(ellipse at 50% 40%, color-mix(in srgb, var(--aura-1) 22%, transparent), var(--void) 70%)' }}>
      <div style={{ position: 'relative', height: '92%', maxWidth: '96%', aspectRatio: '68 / 105' }}>
        <svg viewBox="0 0 68 105" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', background: 'color-mix(in srgb, var(--void-2) 90%, var(--aura-1))' }}>
          <PitchLines />
        </svg>
        {slots.map((s, i) => {
          const p = assignments[i];
          const c = p ? tierColor[p.tier] : 'var(--aura-2)';
          const sel = selectedSlot === i;
          const style: CSSProperties = {
            position: 'absolute',
            left: `${s.x * 100}%`,
            top: `${(1 - s.y) * 100}%`,
            transform: `translate(-50%, -50%) scale(${sel ? 1.2 : 1})`,
            width: 'clamp(34px, 9%, 52px)',
            aspectRatio: '1',
            minHeight: 34,
            borderRadius: 999,
            border: `1.5px ${p ? 'solid' : 'dashed'} ${c}`,
            background: p ? `color-mix(in srgb, ${c} 22%, var(--void))` : 'transparent',
            color: 'var(--text-hi)',
            font: '700 12px var(--font-mono, monospace)',
            boxShadow: sel ? `0 0 0 1px ${c}, 0 0 24px 2px color-mix(in srgb, ${c} 70%, transparent)` : `0 0 14px -2px color-mix(in srgb, ${c} 60%, transparent)`,
            cursor: onSlotClick ? 'pointer' : 'default',
            padding: 0,
          };
          return (
            <button
              key={i}
              type="button"
              style={style}
              aria-pressed={sel}
              aria-label={`${s.role}${p ? `: ${p.name}, number ${p.jerseyNumber}` : ': empty'}`}
              onClick={onSlotClick ? () => onSlotClick(i) : undefined}
            >
              {p ? p.jerseyNumber : s.role}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface TacticsTeaserFallbackProps { formation?: Pick<Formation, 'slots'>; className?: string }

export function TacticsTeaserFallback({ formation, className = '' }: TacticsTeaserFallbackProps) {
  const slots = formation?.slots ?? [];
  return (
    <div aria-hidden="true" className={`pointer-events-none flex items-center justify-center overflow-hidden ${className}`} style={{ perspective: 700 }}>
      <style>{'@keyframes aura-tt-pulse{0%,100%{opacity:.55;transform:scale(.85)}50%{opacity:1;transform:scale(1.15)}}@media (prefers-reduced-motion:reduce){.aura-tt-dot{animation:none!important}}'}</style>
      <div style={{ position: 'relative', width: '44%', maxWidth: 340, aspectRatio: '68 / 105', transform: 'rotateX(48deg) rotateZ(-8deg) translateY(-6%)', transformStyle: 'preserve-3d' }}>
        <svg viewBox="0 0 68 105" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', background: 'color-mix(in srgb, var(--void-2) 85%, var(--aura-1))', boxShadow: '0 0 60px -10px var(--aura-1)' }}>
          <PitchLines strokeWidth={0.6} />
        </svg>
        {slots.map((s, i) => (
          <span
            key={i}
            className="aura-tt-dot"
            style={{
              position: 'absolute', left: `${s.x * 100}%`, top: `${(1 - s.y) * 100}%`, width: '5%', aspectRatio: '1', borderRadius: 999,
              transform: 'translate(-50%,-50%)', background: 'var(--aura-2)', boxShadow: '0 0 12px 3px var(--aura-2)',
              animation: `aura-tt-pulse 2.4s ease-in-out ${(i % 6) * 0.2}s infinite`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Trophies
export function TrophyGlyph({ type, size = 72, color = 'var(--legend)' }: { type: TrophyType; size?: number; color?: string }) {
  const common = { fill: `color-mix(in srgb, ${color} 85%, transparent)`, stroke: color, strokeWidth: 3, strokeLinejoin: 'round' as const };
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 100 120" aria-hidden="true" style={{ filter: `drop-shadow(0 0 10px color-mix(in srgb, ${color} 70%, transparent))` }}>
      {type === 'cup' && (
        <g {...common}>
          <path d="M28 14h44v26c0 18-10 30-22 30S28 58 28 40z" />
          <path d="M28 20H14c0 18 6 26 16 30M72 20h14c0 18-6 26-16 30" fill="none" />
          <path d="M44 70h12v18H44zM30 98h40v10H30zM36 88h28v10H36z" />
        </g>
      )}
      {type === 'medal' && (
        <g {...common}>
          <path d="M34 6l16 34 16-34" fill="none" />
          <circle cx="50" cy="72" r="30" />
          <circle cx="50" cy="72" r="20" fill="none" strokeWidth="2" />
        </g>
      )}
      {type === 'star' && (
        <g {...common}>
          <path d="M50 14l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z" />
          <path d="M42 90h16v10H42zM32 100h36v8H32z" />
        </g>
      )}
    </svg>
  );
}

export function TrophyFallback({ trophies = [], className = '' }: { trophies?: Trophy[]; className?: string }) {
  const perRow = 4;
  const rows: Trophy[][] = [];
  for (let i = 0; i < trophies.length; i += perRow) rows.push(trophies.slice(i, i + perRow));
  if (rows.length === 0) rows.push([]);
  return (
    <div aria-hidden="true" className={`pointer-events-none flex flex-col items-center justify-center gap-6 ${className}`} style={{ background: 'radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--aura-1) 25%, transparent), var(--void) 70%)' }}>
      {rows.map((row, ri) => (
        <div key={ri} style={{ width: 'min(92%, 760px)', minHeight: 110, display: 'flex', justifyContent: 'space-evenly', alignItems: 'flex-end', paddingBottom: 6, borderBottom: '2px solid color-mix(in srgb, var(--aura-2) 55%, transparent)', boxShadow: '0 10px 24px -14px var(--aura-2)' }}>
          {row.map((t) => <TrophyGlyph key={t.id} type={t.type} />)}
        </div>
      ))}
    </div>
  );
}

export function TrophyTeaserFallback({ type = 'cup', className = '' }: { type?: TrophyType; className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none grid place-items-center ${className}`}>
      <div className="rounded-full blur-3xl" style={{ position: 'absolute', inset: '12%', background: 'radial-gradient(circle, color-mix(in srgb, var(--legend) 55%, transparent), transparent 70%)' }} />
      <div style={{ position: 'relative', textAlign: 'center' }}>
        <TrophyGlyph type={type} size={150} />
        <div style={{ width: 150, height: 26, margin: '-2px auto 0', borderRadius: '50%', background: 'radial-gradient(ellipse, color-mix(in srgb, var(--aura-2) 70%, transparent), transparent 70%)' }} />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Portal
export function PortalFallback({ className = '' }: { className?: string }) {
  const rings = [0.98, 0.82, 0.66, 0.5];
  return (
    <div aria-hidden="true" className={`pointer-events-none ${className}`} style={{ aspectRatio: '1' }}>
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div className="absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle, var(--void) 0%, var(--void) 22%, color-mix(in srgb, var(--aura-1) 40%, transparent) 40%, transparent 70%)' }} />
      {rings.map((r, i) => (
        <div
          key={r}
          className="absolute rounded-full"
          style={{
            inset: `${((1 - r) / 2) * 100}%`,
            border: `${i % 2 ? 1 : 2}px ${i % 2 ? 'dashed' : 'solid'} color-mix(in srgb, ${i % 2 ? 'var(--aura-2)' : 'var(--aura-1)'} 80%, transparent)`,
            boxShadow: `0 0 18px -2px color-mix(in srgb, ${i % 2 ? 'var(--aura-2)' : 'var(--aura-1)'} 60%, transparent)`,
          }}
        />
      ))}
      </div>
    </div>
  );
}
