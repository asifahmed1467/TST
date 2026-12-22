// Squad ring (§4.4): entrance + drag / swipe / inertia / snap / keyboard controller (no auto-rotate: the scene owns it).
// Works directly against the real SquadRingScene handle (see types.ts). The controller owns the
// motion (it tweens a card-unit position and calls setRotation) so the feel is identical for any
// card count, and it FOLLOWS the scene (polls getRotation once per tick while not driving) when the
// scene moves itself (click on a side card, controlled activeIndex). No adapter / subscription needed.
import { playSound } from '@/lib/audio';
import { gsap, refreshSoon } from '../gsapSetup';
import { dur, ease, fx, fxRing, fxScroll, stagger } from '../tokens';
import type { Killable, SquadRingHandle } from './types';

const mod = (n: number, m: number) => ((n % m) + m) % m;

// ---------------------------------------------------------------------------
// Entrance
// ---------------------------------------------------------------------------
export interface SquadRingEntranceOptions {
  section: Element;
  getScene: () => SquadRingHandle | null;
  /** Overlay pieces (name, counter, arrows) that ignite in after the ring settles. */
  overlay?: Element | Element[] | null;
  reduced?: boolean;
}

/** Ring spins in from darkness and decelerates onto the active card; overlay ignites. Once. */
export function squadRingEntrance({ section, getScene, overlay, reduced }: SquadRingEntranceOptions): Killable {
  const ui = overlay ? (Array.isArray(overlay) ? overlay : [overlay]) : [];
  // The scene is a lazy chunk and may mount before the trigger fires: keep it dark until we ignite it.
  let intensity0 = 1;
  let primed = false;
  const setDark = (s: SquadRingHandle, v: number) => {
    if (s.setIntro) s.setIntro(v);
    else s.setIntensity?.(intensity0 * v);
  };
  const prime = () => {
    const s = getScene();
    if (!s || primed) return;
    primed = true;
    intensity0 = s.getControls?.().intensity ?? 1;
    setDark(s, 0);
    gsap.ticker.remove(prime);
  };
  const ctx = gsap.context(() => {
    const trigger = { trigger: section, start: fxScroll.revealStart, once: true };
    if (reduced) {
      getScene()?.setIntro?.(1);
      gsap.fromTo(ui, { opacity: 0 }, { opacity: 1, duration: fx.reducedFade, ease: ease.aura, scrollTrigger: trigger });
      return;
    }
    gsap.set(ui, { opacity: 0, y: fx.ignite.y });
    const p = { v: 0 };
    let base = 0;
    (section as HTMLElement).dataset.ringEntering = '1';
    gsap.ticker.add(prime);
    const tl = gsap.timeline({
      scrollTrigger: {
        ...trigger,
        onEnter: () => {
          gsap.ticker.remove(prime);
          const s = getScene();
          if (s && !primed) {
            primed = true;
            intensity0 = s.getControls?.().intensity ?? 1;
          }
          base = s?.getRotation() ?? 0;
          if (s) setDark(s, 0);
        },
      },
      onComplete: () => delete (section as HTMLElement).dataset.ringEntering,
    });
    tl.to(p, {
      v: 1,
      duration: dur.cinematic * 1.4,
      ease: ease.surge,
      onUpdate: () => {
        const s = getScene();
        if (!s) return;
        setDark(s, p.v);
        s.setRotation(base - (1 - p.v) * fxRing.entranceSpin * fxRing.direction);
      },
      onComplete: () => {
        const s = getScene();
        if (!s) return;
        setDark(s, 1);
        s.setRotation(base);
      },
    }).to(ui, { opacity: 1, y: 0, duration: dur.reveal, ease: ease.aura, stagger: stagger.cards }, dur.reveal * 0.6);
  }, section);
  return {
    kill: () => {
      gsap.ticker.remove(prime);
      delete (section as HTMLElement).dataset.ringEntering;
      const s = getScene();
      if (s && primed) setDark(s, 1);
      ctx.revert();
      gsap.set(ui, { clearProps: 'opacity,transform' });
      refreshSoon();
    },
  };
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
export interface SquadRingControllerOptions {
  container: HTMLElement;
  getScene: () => SquadRingHandle | null;
  count: number;
  initialIndex?: number;
  autoRotate?: boolean;
  reduced?: boolean;
  /** Front card changed (drag / keys / auto / scene click). */
  onChange?: (index: number) => void;
}

export interface SquadRingController extends Killable {
  next: () => void;
  prev: () => void;
  goTo: (index: number) => void;
  /** Flip the active card (whoosh + scene.flip). */
  flip: (force?: boolean) => void;
  getIndex: () => number;
  /** Kept for API compatibility (auto-rotate lives in the 3D scene); holds nothing here. */
  setHold: (hold: boolean) => void;
}

export function squadRingController(o: SquadRingControllerOptions): SquadRingController {
  const { container, count } = o;
  const step = count > 0 ? (Math.PI * 2) / count : 0;
  const state = { pos: o.initialIndex ?? 0 }; // continuous, in card units
  // <= fxRing.arcMax cards: the scene fans them in a non-wrapping arc (it clamps the position).
  const arc = count <= fxRing.arcMax;
  const idxOf = (pos: number) => (arc ? Math.min(Math.max(Math.round(pos), 0), count - 1) : mod(Math.round(pos), Math.max(1, count)));
  const clampPos = (t: number) => (arc ? Math.min(Math.max(t, 0), Math.max(count - 1, 0)) : t);
  let index = idxOf(state.pos);
  let tween: gsap.core.Tween | null = null;
  let goal = state.pos; // destination of the running tween, so rapid key presses accumulate
  let dragging = false;
  let visible = true;
  let sceneBound: SquadRingHandle | null = null;
  let killed = false;

  const scene = () => o.getScene();

  const apply = () => {
    scene()?.setRotation(state.pos * step * fxRing.direction);
    const i = idxOf(state.pos);
    if (i !== index) {
      index = i;
      playSound('tick');
      o.onChange?.(index);
    }
  };

  const stopTween = () => {
    tween?.kill();
    tween = null;
  };

  const snapTo = (target: number, inertial = false) => {
    stopTween();
    target = clampPos(target);
    goal = target;
    if (o.reduced) {
      state.pos = target;
      apply();
      return;
    }
    tween = gsap.to(state, {
      pos: target,
      duration: dur.reveal,
      ease: inertial ? ease.aura : ease.glide,
      onUpdate: apply,
      onComplete: () => {
        tween = null;
      },
    });
  };

  const goTo = (i: number) => {
    if (count < 1) return;
    const cur = Math.round(state.pos);
    if (arc) {
      snapTo(i);
      return;
    }
    let d = mod(i, count) - mod(cur, count);
    if (d > count / 2) d -= count;
    if (d < -count / 2) d += count;
    snapTo(cur + d);
  };
  const move = (n: number) => {
    snapTo((tween ? goal : Math.round(state.pos)) + n);
  };

  // --- scene sync (scene is a lazy chunk: its ref is null until it mounts) ---
  // Once per GSAP tick, when we are not driving: adopt the scene's own rotation (click on a side
  // card, controlled activeIndex...) so keys / arrows continue from where it is.
  const entering = () => !!container.closest('[data-ring-entering="1"]');
  const sync = () => {
    if (killed || step === 0 || !visible) return; // off-screen: no per-frame polling
    const s = scene();
    if (!s) {
      sceneBound = null;
      return;
    }
    if (s !== sceneBound) {
      sceneBound = s;
      s.setRotation(state.pos * step * fxRing.direction);
      return;
    }
    if (dragging || tween || entering()) return;
    const pos = s.getRotation() / (step * fxRing.direction);
    if (Math.abs(pos - state.pos) < 1e-4) return;
    state.pos = pos;
    goal = pos;
    const i = idxOf(pos);
    if (i !== index) {
      index = i;
      o.onChange?.(index);
    }
  };
  gsap.ticker.add(sync);

  // Auto-rotate is owned by the 3D scene (SquadRingScene). This controller only drives user input
  // (drag / keys / buttons) and entrance / emphasis choreography; it never rotates on its own.

  // --- pointer drag ------------------------------------------------------
  let startX = 0;
  let startPos = 0;
  let lastX = 0;
  let lastT = 0;
  let vel = 0; // cards per second
  let pid = -1;
  let moved = false;

  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (container.dataset.ringEntering === '1' || container.closest('[data-ring-entering="1"]')) return;
    startX = lastX = e.clientX;
    startPos = state.pos;
    lastT = performance.now();
    vel = 0;
    pid = e.pointerId;
    moved = false;
    stopTween();
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerId !== pid) return;
    const dx = e.clientX - startX;
    if (!moved) {
      if (Math.abs(dx) < fxRing.dragThreshold) return;
      moved = true;
      dragging = true;
      try {
        container.setPointerCapture(pid);
      } catch {
        /* pointer already gone */
      }
      container.dataset.dragging = '1';
    }
    const now = performance.now();
    const dt = Math.max(1, now - lastT) / 1000;
    const inst = -(e.clientX - lastX) / fxRing.dragPx / dt;
    vel = vel * 0.7 + inst * 0.3;
    lastX = e.clientX;
    lastT = now;
    const raw = startPos - dx / fxRing.dragPx;
    state.pos = arc ? Math.min(Math.max(raw, -0.35), count - 1 + 0.35) : raw;
    apply();
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== pid) return;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    pid = -1;
    if (!moved) {
      return;
    }
    try {
      container.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    delete container.dataset.dragging;
    const fling = Math.max(-fxRing.maxFling, Math.min(fxRing.maxFling, vel * fxRing.inertia));
    dragging = false;
    snapTo(Math.round(state.pos + fling), true);
  };
  // A drag must not register as a click on the card underneath.
  const onClickCapture = (e: MouseEvent) => {
    if (moved) {
      e.stopPropagation();
      e.preventDefault();
      moved = false;
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') move(1);
    else if (e.key === 'ArrowLeft') move(-1);
    else if (e.key === 'Home') goTo(0);
    else if (e.key === 'End') goTo(count - 1);
    else return;
    e.preventDefault();
  };

  container.style.touchAction = 'pan-y';
  container.addEventListener('pointerdown', onDown);
  container.addEventListener('click', onClickCapture, true);
  container.addEventListener('keydown', onKey);
  const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([en]) => (visible = !!en?.isIntersecting)) : null;
  io?.observe(container);

  return {
    next: () => move(1),
    prev: () => move(-1),
    goTo,
    flip: (force) => {
      playSound('whoosh');
      scene()?.flip(force);
    },
    getIndex: () => index,
    setHold: () => undefined,
    kill: () => {
      killed = true;
      gsap.ticker.remove(sync);
      stopTween();
      io?.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      container.removeEventListener('pointerdown', onDown);
      container.removeEventListener('click', onClickCapture, true);
      container.removeEventListener('keydown', onKey);
      delete container.dataset.dragging;
    },
  };
}
