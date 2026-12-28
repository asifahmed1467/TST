import { useSyncExternalStore } from 'react';
import { Volume2 } from 'lucide-react';
import { musicBlocked } from '@/lib/music';
import { useAppStore } from '@/store/useAppStore';

/** Shown only while the browser is blocking autoplay: any tap/click/key anywhere starts the phonk. */
export function MusicPrompt() {
  const blocked = useSyncExternalStore(musicBlocked.subscribe, musicBlocked.get, () => false);
  const loaderDone = useAppStore((s) => s.loaderDone);
  if (!blocked || !loaderDone) return null;
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[90] md:bottom-6 flex justify-center px-4"
    >
      <p
        className="flex items-center gap-2 rounded-full border border-white/15 bg-void-2/90 px-5 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-text-hi backdrop-blur"
        style={{ boxShadow: '0 0 28px -4px var(--aura-1)', animation: 'music-pulse 1.8s var(--ease-breathe) infinite' }}
      >
        <Volume2 aria-hidden size={16} /> Tap anywhere to play the music
      </p>
    </div>
  );
}

export default MusicPrompt;
