// CSS/SVG 2D pitch (the fully working board; the WebGL PitchScene is an optional upgrade).
// Tokens sit at the formation's normalised slot positions; formation changes glide along curved paths
// (useDomFormationMotion, 0.9s, staggered).
// Camera presets tilt the pitch plane in CSS 3D (Broadcast / Top-down / Behind-goal).
import { memo, useEffect, useLayoutEffect, useRef, useState, type DragEvent } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { AuraButton } from '@/components/ui/AuraButton';
import { resolvePhoto } from '@/components/ui/PlayerPhoto';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { dur, easeBezier, useDomFormationMotion } from '@/motion';
import type { Formation } from '@/types/formation';
import type { Player } from '@/types/player';

export type CameraPreset = 'broadcast' | 'top' | 'behind';
export const CAMERAS: { id: CameraPreset; label: string }[] = [
  { id: 'broadcast', label: 'Broadcast' },
  { id: 'top', label: 'Top-down' },
  { id: 'behind', label: 'Behind goal' },
];
const CAM: Record<CameraPreset, { tilt: number; scale: number; y: number }> = {
  broadcast: { tilt: 26, scale: 1.08, y: 0 },
  top: { tilt: 0, scale: 1, y: 0 },
  behind: { tilt: 56, scale: 1.1, y: 4 },
};
const GLIDE = easeBezier.glide as unknown as [number, number, number, number];

export const DRAG_MIME = 'text/plain';

interface Pitch2DProps {
  formation: Formation;
  /** Player slug per slot. */
  slots: (string | null)[];
  bySlug: Map<string, Player>;
  camera: CameraPreset;
  selectedSlot: number | null;
  onSlot: (index: number) => void;
  /** Payload is `bench:<slug>` or `slot:<index>`. */
  onDropOn: (index: number, payload: string) => void;
}

function PitchLines() {
  const line = { fill: 'none', stroke: 'color-mix(in srgb, var(--aura-2) 55%, transparent)', strokeWidth: 0.35 } as const;
  return (
    <svg viewBox="0 0 68 105" aria-hidden className="absolute inset-0 h-full w-full" preserveAspectRatio="none" style={{ filter: 'drop-shadow(0 0 1.5px color-mix(in srgb, var(--aura-2) 70%, transparent))' }}>
      <rect x="1" y="1" width="66" height="103" {...line} />
      <line x1="1" y1="52.5" x2="67" y2="52.5" {...line} />
      <circle cx="34" cy="52.5" r="9.15" {...line} />
      <circle cx="34" cy="52.5" r="0.6" fill="var(--aura-2)" />
      {/* penalty areas, six-yard boxes, arcs */}
      <rect x="13.85" y="1" width="40.3" height="16.5" {...line} />
      <rect x="24.85" y="1" width="18.3" height="5.5" {...line} />
      <path d="M 26.7 17.5 A 9.15 9.15 0 0 0 41.3 17.5" {...line} />
      <rect x="13.85" y="87.5" width="40.3" height="16.5" {...line} />
      <rect x="24.85" y="98.5" width="18.3" height="5.5" {...line} />
      <path d="M 26.7 87.5 A 9.15 9.15 0 0 1 41.3 87.5" {...line} />
    </svg>
  );
}

interface TokenProps {
  index: number;
  role: string;
  player: Player | undefined;
  elRef: (el: HTMLDivElement | null) => void;
  size: number;
  selected: boolean;
  overSlot: boolean;
  negTilt: ReturnType<typeof useTransform<number, number>>;
  onSlot: (i: number) => void;
  onDragEnter: (i: number | null) => void;
  onDropOn: (i: number, payload: string) => void;
}

const Token = memo(function Token({ index, role, player, elRef, size, selected, overSlot, negTilt, onSlot, onDragEnter, onDropOn }: TokenProps) {
  const w = size + 36;
  const label = player ? `${role}: ${player.name}, number ${player.jerseyNumber}` : `${role}: empty slot`;
  const onDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };
  return (
    <div
      ref={elRef}
      className="absolute left-0 top-0"
      style={{ width: size, height: size, zIndex: selected || overSlot ? 5 : 1 }}
    >
      <motion.div style={{ rotateX: negTilt, transformOrigin: '50% 100%', width: size, height: size }} className="relative">
        <AuraButton
          idle={Boolean(player)}
          aria-pressed={selected}
          aria-label={label}
          draggable={Boolean(player)}
          data-testid="pitch-slot"
          data-slot={index}
          data-tier={player?.tier}
          onClick={() => onSlot(index)}
          onDragStart={(e) => {
            e.dataTransfer.setData(DRAG_MIME, `slot:${index}`);
            e.dataTransfer.effectAllowed = 'move';
          }}
          onDragEnter={() => onDragEnter(index)}
          onDragOver={onDragOver}
          onDragLeave={() => onDragEnter(null)}
          onDrop={(e) => {
            e.preventDefault();
            onDragEnter(null);
            const payload = e.dataTransfer.getData(DRAG_MIME);
            if (payload) onDropOn(index, payload);
          }}
          className="grid place-items-center overflow-hidden rounded-full border-2 font-mono font-bold text-text-hi"
          style={{
            width: size,
            height: size,
            fontSize: size * 0.36,
            borderColor: player ? 'var(--c)' : 'color-mix(in srgb, var(--aura-2) 55%, transparent)',
            borderStyle: player ? 'solid' : 'dashed',
            background: player ? 'color-mix(in srgb, var(--c) 22%, var(--void-2))' : 'color-mix(in srgb, var(--void) 55%, transparent)',
            boxShadow: selected || overSlot ? 'var(--glow-charged)' : player ? 'var(--glow-soft)' : 'none',
            ['--c' as string]: player ? undefined : 'var(--aura-2)',
          }}
        >
          {player ? (
            player.photo ? (
              <img src={resolvePhoto(player.photo)} alt="" draggable={false} className="h-full w-full object-cover object-top" />
            ) : (
              <span>{player.jerseyNumber}</span>
            )
          ) : (
            <span className="text-[0.6rem] uppercase tracking-wider text-text-mid" style={{ fontSize: size * 0.24 }}>{role}</span>
          )}
        </AuraButton>
        <span
          aria-hidden
          className="absolute left-1/2 top-full mt-1 -translate-x-1/2 truncate rounded-full px-1.5 font-mono text-[0.62rem] font-semibold uppercase leading-4 tracking-wide text-text-hi sm:text-[0.68rem]"
          style={{ maxWidth: w, background: 'color-mix(in srgb, var(--void) 70%, transparent)', textShadow: '0 1px 6px #000' }}
        >
          {player ? player.name : role}
        </span>
      </motion.div>
    </div>
  );
});

export function Pitch2D({ formation, slots, bySlug, camera, selectedSlot, onSlot, onDropOn }: Pitch2DProps) {
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [dim, setDim] = useState({ w: 0, h: 0 });
  const [over, setOver] = useState<number | null>(null);
  const tokenEls = useRef<(HTMLElement | null)[]>([]);
  const lastFormation = useRef<string | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => setDim({ w: el.offsetWidth, h: el.offsetHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const tilt = useMotionValue(CAM[camera].tilt);
  const scale = useMotionValue(CAM[camera].scale);
  const lift = useMotionValue(CAM[camera].y);
  const negTilt = useTransform(tilt, (v) => -v);
  const yPct = useTransform(lift, (v) => `${v}%`);
  useEffect(() => {
    const c = CAM[camera];
    const o = reduced ? { duration: 0 } : { duration: dur.cinematic, ease: GLIDE };
    const a = [animate(tilt, c.tilt, o), animate(scale, c.scale, o), animate(lift, c.y, o)];
    return () => a.forEach((x) => x.stop());
  }, [camera, reduced, tilt, scale, lift]);

  const size = dim.w < 420 ? 44 : 56;

  // Tokens are placed + glided by the motion engine (snap on first paint, curved 0.9s move on change).
  const count = dim.w > 0 ? formation.slots.length : 0;
  const fm = useDomFormationMotion(box, tokenEls, { count });
  useLayoutEffect(() => {
    if (!count) return;
    if (lastFormation.current === null) fm.snapTo(formation.slots);
    else if (lastFormation.current !== formation.name) fm.moveTo(formation.slots);
    lastFormation.current = formation.name;
  }, [count, formation, fm]);

  return (
    <div className="relative mx-auto w-full" style={{ maxWidth: 'min(34rem, calc(76dvh * 0.6476))', perspective: 1100 }}>
      <motion.div
        ref={box}
        data-testid="pitch-2d"
        role="group"
        aria-label={`Pitch, formation ${formation.name}`}
        className="relative aspect-[68/105] w-full rounded-[22px]"
        style={{
          rotateX: tilt,
          scale,
          y: yPct,
          transformOrigin: '50% 100%',
          transformStyle: 'preserve-3d',
          background:
            'repeating-linear-gradient(to bottom, color-mix(in srgb, var(--aura-1) 9%, var(--void-2)) 0 9.52%, color-mix(in srgb, var(--aura-1) 4%, var(--void-2)) 9.52% 19.05%)',
          boxShadow: 'var(--glow-soft)',
          ['--c' as string]: 'var(--aura-2)',
        }}
      >
        <PitchLines />
        <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[22px]" style={{ background: 'radial-gradient(ellipse at 50% 100%, transparent 40%, color-mix(in srgb, var(--void) 70%, transparent) 100%)' }} />
        {dim.w > 0 &&
          formation.slots.map((s, i) => {
            const p = slots[i] ? bySlug.get(slots[i] as string) : undefined;
            return (
              <Token
                key={i}
                index={i}
                role={s.role}
                player={p}
                elRef={(el) => {
                  tokenEls.current[i] = el;
                }}
                size={size}
                selected={selectedSlot === i}
                overSlot={over === i}
                negTilt={negTilt}
                onSlot={onSlot}
                onDragEnter={setOver}
                onDropOn={onDropOn}
              />
            );
          })}
      </motion.div>
    </div>
  );
}

export default Pitch2D;
