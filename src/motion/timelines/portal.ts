// Portal (§4.10 JoinCTA ring stack, or the 3D Portal object): the full Breathe / Charge / Surge set.
//   idle   rings orbit at different speeds / directions, halo Breathes
//   hover  rings spin up (orbit timeScale -> fxPortal.hoverSpeed) and the halo + 3D uCharge/uIntensity brighten (Charge)
//   press  Surge: shockwave ring + flash + boom, with a short extra spin spike
// Works on DOM rings and, through `getDrive`, on a 3D portal's uniforms (uCharge / uIntensity / speed / shockwave).
// Reduced: no rotation, no scale; halo brightness / opacity change only.
import { playSound } from '@/lib/audio';
import { breathe } from '../primitives/breathe';
import { charge, type ChargeHandle } from '../primitives/charge';
import { orbit, type OrbitHandle } from '../primitives/orbit';
import { surge } from '../primitives/surge';
import type { Drive } from '../primitives/target';
import { dur, durFx, fx, fxPortal } from '../tokens';
import { gsap } from '../gsapSetup';
import type { Killable, PortalDrive } from './types';

export interface PortalRing {
  el: Element;
  /** Seconds per revolution (default fx.orbit.mid). */
  period?: number;
  /** 1 clockwise, -1 counter (default alternates by index). */
  direction?: 1 | -1;
}

export interface PortalMotionOptions {
  /** Element that receives hover / focus / press (position:relative). */
  host: HTMLElement;
  rings?: PortalRing[];
  /** Glow layer: Breathes at idle, Charges on hover. */
  halo?: Element | null;
  /** 3D side, resolved lazily each interaction. */
  getDrive?: () => PortalDrive | null;
  /** Attach pointer / focus listeners on `host` (default true). Set false to call hover()/press() yourself. */
  bind?: boolean;
  reduced?: boolean;
}

export interface PortalMotionHandle extends Killable {
  hover: (on: boolean) => void;
  press: (origin?: { x: number; y: number }) => void;
}

export function portalMotion(o: PortalMotionOptions): PortalMotionHandle {
  const { host, reduced } = o;
  const orbits: OrbitHandle[] = (o.rings ?? []).map((r, i) =>
    orbit(r.el, { period: r.period ?? fx.orbit.mid, direction: r.direction ?? (i % 2 === 0 ? 1 : -1), reduced }),
  );
  const idle = o.halo ? breathe(o.halo, { reduced }) : null;
  const haloCharge: ChargeHandle | null = o.halo ? charge(o.halo, { reduced, jitter: false }) : null;
  let driveCharge: ChargeHandle | null = null;
  let driveRef: PortalDrive | null = null;
  let hovering = false;
  let pressTimer: gsap.core.Tween | null = null;

  const driveHandle = () => {
    const d = o.getDrive?.() ?? null;
    if (d !== driveRef) {
      driveCharge?.kill();
      driveRef = d;
      driveCharge = d ? charge(d as Drive, { reduced }) : null;
    }
    return driveCharge;
  };
  const restSpeed = () => (hovering ? fxPortal.hoverSpeed : 1);

  const hover = (on: boolean) => {
    if (on === hovering) return;
    hovering = on;
    if (on) playSound('tick');
    orbits.forEach((r) => r.setSpeed(restSpeed()));
    if (on) {
      haloCharge?.start();
      driveHandle()?.start();
    } else {
      haloCharge?.stop();
      driveHandle()?.stop();
    }
  };

  const press = (origin?: { x: number; y: number }) => {
    surge(host, { origin, reduced, sound: 'boom' });
    const d = driveHandle() ? driveRef : null;
    if (d) surge(d as Drive, { reduced, sound: false });
    if (reduced) return;
    orbits.forEach((r) => r.setSpeed(fxPortal.pressSpeed, durFx.press));
    pressTimer?.kill();
    pressTimer = gsap.delayedCall(dur.ui, () => orbits.forEach((r) => r.setSpeed(restSpeed(), dur.reveal)));
  };

  const enter = () => hover(true);
  const leave = () => hover(false);
  const down = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    press({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
  };
  if (o.bind !== false) {
    host.addEventListener('pointerenter', enter);
    host.addEventListener('pointerleave', leave);
    host.addEventListener('focusin', enter);
    host.addEventListener('focusout', leave);
    host.addEventListener('pointerdown', down);
  }

  return {
    hover,
    press,
    kill: () => {
      host.removeEventListener('pointerenter', enter);
      host.removeEventListener('pointerleave', leave);
      host.removeEventListener('focusin', enter);
      host.removeEventListener('focusout', leave);
      host.removeEventListener('pointerdown', down);
      pressTimer?.kill();
      orbits.forEach((r) => r.kill());
      idle?.kill();
      haloCharge?.kill();
      driveCharge?.kill();
    },
  };
}
