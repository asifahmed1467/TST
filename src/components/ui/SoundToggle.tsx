import { useRef } from 'react';
import { VolumeX } from 'lucide-react';
import { useAuraInteraction } from '@/motion';
import { useAppStore } from '@/store/useAppStore';

const BARS = [0.6, 1, 0.75, 0.9];

/** Equalizer icon wired to audioOn. Controls the background track (src/lib/music.ts). */
export function SoundToggle({ className = '' }: { className?: string }) {
  const audioOn = useAppStore((s) => s.audioOn);
  const toggle = useAppStore((s) => s.toggleAudio);
  const ref = useRef<HTMLButtonElement>(null);
  useAuraInteraction(ref);
  return (
    <button
      ref={ref}
      type="button"
      onClick={toggle}
      aria-pressed={audioOn}
      aria-label={audioOn ? 'Sound on, click to mute' : 'Sound off, click to enable'}
      className={`relative grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-glass text-text-hi transition-colors hover:border-[color:var(--aura-2)] ${className}`}
    >
      {audioOn ? (
        <span aria-hidden className="flex h-4 items-end gap-[3px]">
          {BARS.map((h, i) => (
            <span
              key={i}
              className="w-[3px] origin-bottom rounded-full bg-current"
              style={{ height: '100%', animation: `eq-bar ${0.9 + h * 0.5}s var(--ease-breathe) ${i * 0.12}s infinite` }}
            />
          ))}
        </span>
      ) : (
        <VolumeX aria-hidden size={18} className="text-text-mid" />
      )}
    </button>
  );
}

export default SoundToggle;
