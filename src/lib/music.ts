// Background music track (public/sounds/aura-farming.mp3). Starts automatically when the site opens; browsers block audible
// autoplay until a user gesture, so if play() is rejected we start on the first
// pointer/key/touch event. Muting (SoundToggle) persists in localStorage and is respected.
import { useAppStore } from '@/store/useAppStore';

const SRC = '/sounds/aura-farming.mp3';
const TARGET = 0.6;
let el: HTMLAudioElement | null = null;
let started = false;
let fade = 0;
let blocked = false;
const listeners = new Set<() => void>();
const setBlocked = (b: boolean) => {
  if (blocked === b) return;
  blocked = b;
  listeners.forEach((l) => l());
};
/** For useSyncExternalStore: true while music is wanted but the browser is waiting for a gesture. */
export const musicBlocked = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  get: () => blocked,
};

function audio(): HTMLAudioElement {
  if (!el) {
    el = new Audio(SRC);
    el.loop = true;
    el.preload = 'none';
    el.volume = 0;
  }
  return el;
}

function fadeTo(to: number, ms: number, done?: () => void) {
  const a = audio();
  cancelAnimationFrame(fade);
  const from = a.volume;
  const t0 = performance.now();
  const step = () => {
    // performance.now(), not the rAF timestamp (which can precede t0 and make k negative -> volume throws).
    const k = Math.max(0, Math.min(1, (performance.now() - t0) / ms));
    a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) fade = requestAnimationFrame(step);
    else done?.();
  };
  fade = requestAnimationFrame(step);
}

function tryPlay(): Promise<boolean> {
  const a = audio();
  return a.play().then(
    () => {
      started = true;
      setBlocked(false);
      fadeTo(TARGET, 2500);
      return true;
    },
    () => {
      setBlocked(useAppStore.getState().audioOn);
      return false;
    },
  );
}

export function initMusic(): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const on = () => useAppStore.getState().audioOn;
  const gesture = () => {
    if (on() && !started) {
      void tryPlay().then((ok) => {
        if (ok) removeGestures();
      });
    }
  };
  const events = ['pointerdown', 'keydown', 'touchend', 'click'] as const;
  const removeGestures = () => events.forEach((e) => window.removeEventListener(e, gesture));
  events.forEach((e) => window.addEventListener(e, gesture, { passive: true }));

  // Phones block autoplay anyway: don't download the 4 MB track until the first tap.
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (on()) {
    if (touch) setBlocked(true);
    else void tryPlay().then((ok) => ok && removeGestures());
  }

  const unsub = useAppStore.subscribe((s, p) => {
    if (s.audioOn === p.audioOn) return;
    if (s.audioOn) {
      void tryPlay();
    } else {
      setBlocked(false);
      if (el) fadeTo(0, 400, () => {
        el?.pause();
        started = false;
      });
    }
  });
  const vis = () => {
    if (!el) return;
    if (document.hidden) el.pause();
    else if (on() && started) void el.play().catch(() => undefined);
  };
  document.addEventListener('visibilitychange', vis);
  return () => {
    unsub();
    removeGestures();
    document.removeEventListener('visibilitychange', vis);
    cancelAnimationFrame(fade);
    el?.pause();
  };
}
