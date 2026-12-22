// Trophy cabinet (§5.4): hover / tap a trophy and it lifts, rotates and its spotlight intensifies.
// ONE controller drives both the CSS cards (below the 3D shelf, or the whole page without WebGL)
// and the 3D trophies, matched by index: hover(i) lifts card i and trophy i together.
//   idle  -> Breathe (owned by the scene / host)      hover / select -> Charge (lift, spin, spot, glow)
//   press -> Surge (shockwave ring + flash, boom)     others while one is selected -> dimmed spotlight
// Reduced motion: no lift, no spin, no tilt; glow / spotlight changes cross-fade only.
import { playSound } from '@/lib/audio';
import { gsap } from '../gsapSetup';
import { charge, type ChargeHandle } from '../primitives/charge';
import { surge } from '../primitives/surge';
import type { Drive } from '../primitives/target';
import { dur, ease, easeLoop, fx, fxTrophy } from '../tokens';
import type { Killable, TrophyDrive, TrophySceneMotionHandle } from './types';

export interface TrophyMotionOptions {
  /** CSS cards, index-aligned with the trophies (entries may be null while refs fill). */
  getCards?: () => ReadonlyArray<HTMLElement | null>;
  /** 3D side (lazy: may return null until the scene mounts). */
  getScene?: () => TrophySceneMotionHandle | null;
  reduced?: boolean;
}

export interface TrophyMotionHandle extends Killable {
  /** Pointer / focus enters trophy i. */
  hover: (i: number) => void;
  /** Pointer / focus leaves trophy i (a selected trophy stays raised). */
  leave: (i: number) => void;
  /** Press / click: Surge ring + boom on trophy i. */
  press: (i: number) => void;
  /** Keep trophy i raised + lit and dim the rest (info panel open). `null` clears. */
  select: (i: number | null) => void;
  getSelected: () => number | null;
}

type Level = 'idle' | 'on' | 'dim';

const TAU = Math.PI * 2;
const accessor = (d: TrophyDrive, k: keyof TrophyDrive) => ({
  get value() {
    return d[k];
  },
  set value(v: number) {
    d[k] = v;
  },
});
/** A TrophyDrive seen as a generic Drive so `surge()` can spike it (spot <- uIntensity, charge <- uCharge). */
const asDrive = (d: TrophyDrive): Drive => ({ uCharge: accessor(d, 'charge'), uIntensity: accessor(d, 'spot') });

export function trophyMotion(o: TrophyMotionOptions): TrophyMotionHandle {
  const reduced = !!o.reduced;
  const hovered = new Set<number>();
  let selected: number | null = null;
  const chargers = new Map<number, ChargeHandle>();
  const spins = new Map<number, gsap.core.Tween>();
  const levels = new Map<number, Level>();
  let killed = false;

  const card = (i: number) => o.getCards?.()[i] ?? null;
  const drive = (i: number): TrophyDrive | null => o.getScene?.()?.getTrophies()[i] ?? null;
  const wake = () => o.getScene?.()?.invalidate?.();

  const levelOf = (i: number): Level => (selected === i || hovered.has(i) ? 'on' : selected !== null ? 'dim' : 'idle');

  const settleSpin = (i: number, d: TrophyDrive) => {
    spins.get(i)?.kill();
    spins.delete(i);
    // Settle facing front: next whole revolution, a heavy glide.
    gsap.to(d, { spin: Math.ceil(d.spin / TAU - 1e-3) * TAU, duration: dur.reveal, ease: ease.glide, overwrite: 'auto', onUpdate: wake });
  };

  const applyCard = (i: number, level: Level) => {
    const el = card(i);
    if (!el) return;
    let ch = chargers.get(i);
    if (!ch) {
      ch = charge(el, { reduced, jitter: false });
      chargers.set(i, ch);
    }
    const on = level === 'on';
    if (on) ch.start();
    else ch.stop();
    if (reduced) return;
    gsap.to(el, {
      y: on ? -fxTrophy.liftPx : 0,
      rotationY: on ? fxTrophy.tiltDeg : 0,
      transformPerspective: fxTrophy.perspective,
      duration: dur.ui,
      ease: ease.aura,
      overwrite: 'auto',
    });
  };

  const applyDrive = (i: number, level: Level) => {
    const d = drive(i);
    if (!d) return;
    const t = reduced ? fx.reducedFade : dur.ui;
    const on = level === 'on';
    const spot = on ? fxTrophy.spotHover : level === 'dim' ? fxTrophy.spotDim : fxTrophy.spotIdle;
    gsap.to(d, { spot, charge: on ? 1 : 0, duration: t, ease: ease.aura, overwrite: 'auto', onUpdate: wake });
    if (reduced) return;
    gsap.to(d, { lift: on ? 1 : 0, duration: dur.ui, ease: ease.aura, overwrite: 'auto', onUpdate: wake });
    if (on) {
      if (!spins.has(i)) {
        const tw = gsap.to(d, { spin: `+=${TAU}`, duration: fxTrophy.spinPeriod, ease: easeLoop, repeat: -1, onUpdate: wake });
        tw.timeScale(0); // ramp up: heavy, never a jump to full speed
        gsap.to(tw, { timeScale: 1, duration: dur.reveal, ease: ease.aura });
        spins.set(i, tw);
      }
    } else if (spins.has(i)) {
      settleSpin(i, d);
    }
  };

  // `overwrite: 'auto'` on `d` would also kill the running spin; spin is re-created above when needed.
  const apply = (i: number) => {
    const level = levelOf(i);
    if (levels.get(i) === level) return;
    levels.set(i, level);
    applyCard(i, level);
    applyDrive(i, level);
  };
  const applyAll = () => {
    const n = Math.max(o.getCards?.().length ?? 0, o.getScene?.()?.getTrophies().length ?? 0);
    for (let i = 0; i < n; i++) apply(i);
  };

  return {
    hover: (i) => {
      if (killed) return;
      if (!hovered.has(i)) playSound('tick');
      hovered.add(i);
      apply(i);
    },
    leave: (i) => {
      if (killed) return;
      hovered.delete(i);
      apply(i);
    },
    press: (i) => {
      if (killed) return;
      const el = card(i);
      if (el) surge(el, { reduced, sound: 'boom' });
      const d = drive(i);
      if (d) surge(asDrive(d), { reduced, sound: el ? false : 'boom' });
    },
    select: (i) => {
      if (killed) return;
      selected = i;
      applyAll();
    },
    getSelected: () => selected,
    kill: () => {
      killed = true;
      spins.forEach((t) => t.kill());
      spins.clear();
      chargers.forEach((c) => c.kill());
      chargers.clear();
      const els = (o.getCards?.() ?? []).filter(Boolean) as HTMLElement[];
      gsap.killTweensOf(els);
      gsap.set(els, { clearProps: 'transform,filter' });
      o.getScene?.()?.getTrophies().forEach((d) => gsap.killTweensOf(d));
    },
  };
}
