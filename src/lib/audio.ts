// Procedural Web Audio sounds (no asset files). OFF by default; every call is gated by
// useAppStore.audioOn. Autoplay-policy safe: the AudioContext is only created after a real user
// gesture (pointerdown / keydown / touchend / click), resumed on every gesture while suspended or
// 'interrupted' (iOS), and sounds requested while the context is not running are DROPPED, never
// queued (a suspended context has a frozen clock, so queued ticks would all fire at once on resume).
import { useAppStore } from '@/store/useAppStore';

export type SoundName = 'drone' | 'tick' | 'whoosh' | 'boom';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let synced = false;
let gestured = false;

const MASTER = 0.5;

const hasGesture = () => gestured || (typeof navigator !== 'undefined' && !!(navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive);

function ensure(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = MASTER;
    master.connect(ctx.destination);
  }
  return ctx;
}

/** Context that is allowed to make noise right now, or null (and tries to wake it). */
function running(): AudioContext | null {
  if (!ctx) {
    if (!hasGesture()) return null;
    if (!ensure()) return null;
  }
  const c = ctx!;
  if (c.state !== 'running') {
    void c.resume().catch(() => undefined);
    return null; // drop this sound; the next one plays once resume() lands
  }
  return c;
}

function noise(c: AudioContext): AudioBuffer {
  if (noiseBuf) return noiseBuf;
  const len = c.sampleRate * 1.5;
  noiseBuf = c.createBuffer(1, len, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

/** Exponential envelope helper: attack to `peak`, decay to ~0 at `end`. */
function env(g: GainNode, t: number, peak: number, attack: number, end: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + end);
}

function tick(c: AudioContext) {
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(2100, t);
  o.frequency.exponentialRampToValueAtTime(1500, t + 0.05);
  env(g, t, 0.07, 0.004, 0.06);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + 0.08);
}

function whoosh(c: AudioContext) {
  const t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 0.9;
  f.frequency.setValueAtTime(300, t);
  f.frequency.exponentialRampToValueAtTime(3200, t + 0.28);
  f.frequency.exponentialRampToValueAtTime(900, t + 0.55);
  const g = c.createGain();
  env(g, t, 0.22, 0.18, 0.6);
  src.connect(f).connect(g).connect(master!);
  src.start(t);
  src.stop(t + 0.65);
}

function boom(c: AudioContext) {
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.8);
  env(g, t, 0.55, 0.01, 1.0);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + 1.05);
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1400, t);
  lp.frequency.exponentialRampToValueAtTime(120, t + 0.5);
  const ng = c.createGain();
  env(ng, t, 0.25, 0.005, 0.5);
  src.connect(lp).connect(ng).connect(master!);
  src.start(t);
  src.stop(t + 0.55);
}

export function playSound(name: SoundName): void {
  if (!useAppStore.getState().audioOn) return;
  if (name === 'drone') return; // ambient bed is now the background music track (lib/music.ts)
  const c = running();
  if (!c || !master) return;
  if (name === 'tick') tick(c);
  else if (name === 'whoosh') whoosh(c);
  else if (name === 'boom') boom(c);
}

/**
 * Unlock/resume the UI-sound AudioContext on user gestures. Idempotent; called once from
 * useLenis (App-level). Browsers only start audio after a gesture, so the drone starts
 * on the first pointer/key press after audio is switched on.
 */
export function initAudioSync(): () => void {
  if (synced || typeof window === 'undefined') return () => undefined;
  synced = true;
  const arm = () => {
    gestured = true;
    if (!useAppStore.getState().audioOn) return;
    // First gesture creates + resumes the context; the drone starts once it is really running.
    const c = ensure();
    if (!c) return;
    void c.resume().catch(() => undefined);
  };
  // The toggle click is itself a gesture, but also retry on the next one (persisted ON state).
  window.addEventListener('pointerdown', arm, { passive: true });
  window.addEventListener('touchend', arm, { passive: true });
  window.addEventListener('click', arm, { passive: true });
  window.addEventListener('keydown', arm);
  const vis = () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend().catch(() => undefined);
    else if (useAppStore.getState().audioOn && gestured) void ctx.resume().catch(() => undefined);
  };
  document.addEventListener('visibilitychange', vis);
  return () => {
    synced = false;
    window.removeEventListener('pointerdown', arm);
    window.removeEventListener('touchend', arm);
    window.removeEventListener('click', arm);
    window.removeEventListener('keydown', arm);
    document.removeEventListener('visibilitychange', vis);
  };
}
