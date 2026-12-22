// Join CTA (§4.10): concentric rings circling in alternate directions around a magnetic core.
// DOM rings are the fallback; with WebGL the lazy PortalScene renders behind the button and
// usePortalMotion drives its controls (charge / speed / intensity) alongside the DOM rings.
import { lazy, Suspense, useRef, useState } from 'react';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { SceneBoundary } from '@/components/ui/SceneBoundary';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { dur, fx, usePortalMotion } from '@/motion';
import type { PortalDrive } from '@/motion/timelines/types';
import { useAppStore } from '@/store/useAppStore';
import type { PortalHandle } from '@/three/scenes/PortalScene';

const PortalScene = lazy(() => import('@/three/scenes/PortalScene'));

/** Plain `{ value }` adapters over the scene's live controls (so gsap can tween them). */
function makeDrive(h: PortalHandle): PortalDrive {
  const c = h.getControls();
  let fired = false;
  return {
    uCharge: { get value() { return c.charge; }, set value(v: number) { c.charge = v; } },
    uIntensity: { get value() { return c.intensity; }, set value(v: number) { c.intensity = v; } },
    speed: { get value() { return c.speed; }, set value(v: number) { c.speed = v; } },
    shockwave: {
      get value() { return 0; },
      set value(v: number) {
        if (v > 0 && !fired) { fired = true; h.surge(); }
        else if (v <= 0) fired = false;
      },
    },
  };
}

export function JoinCTA() {
  const a = useRef<HTMLDivElement>(null);
  const b = useRef<HTMLDivElement>(null);
  const c = useRef<HTMLDivElement>(null);
  const halo = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<PortalHandle>(null);
  const drive = useRef<{ h: PortalHandle; d: PortalDrive } | null>(null);
  const webglOk = useAppStore((s) => s.webglOk);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const { ref: portal, inView } = useInViewOnce<HTMLDivElement>({ rootMargin: '200px 0px', threshold: 0 });
  const use3D = webglOk && !failed && inView;

  usePortalMotion(portal, {
    rings: [
      { ref: a, period: fx.orbit.fast },
      { ref: b, period: fx.orbit.mid, direction: -1 },
      { ref: c, period: fx.orbit.slow },
    ],
    halo,
    getDrive: () => {
      const h = sceneRef.current;
      if (!h) return null;
      if (drive.current?.h !== h) drive.current = { h, d: makeDrive(h) };
      return drive.current.d;
    },
  });

  return (
    <section id="join" aria-labelledby="join-title" className="section-pad relative overflow-hidden text-center">
      <SectionHeading
        id="join-title"
        align="center"
        eyebrow="Recruitment open"
        title="Step into the aura"
        lead="Think you have what it takes? Try out with the squad and earn your number."
      />
      <div ref={portal} className="relative mx-auto mt-10 grid aspect-square w-[min(86vw,32rem)] place-items-center md:mt-14">
        <div ref={halo} aria-hidden className="absolute inset-[14%] rounded-full blur-3xl" style={{ background: 'var(--grad-nebula)', opacity: 0.4 }} />
        <div aria-hidden className="absolute inset-0 transition-opacity" style={{ opacity: ready ? 0.18 : 1, transitionDuration: `${dur.reveal}s` }}>
          <div ref={a} className="portal-ring inset-0" />
          <div ref={b} className="portal-ring portal-ring--b inset-[11%]" />
          <div ref={c} className="portal-ring portal-ring--c inset-[22%]" />
        </div>
        {use3D ? (
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <SceneBoundary fallback={null} onError={() => setFailed(true)}>
              <Suspense fallback={null}>
                <PortalScene ref={sceneRef} className="absolute inset-0" onReady={() => setReady(true)} />
              </Suspense>
            </SceneBoundary>
          </div>
        ) : null}
        <MagneticButton
          to="/join"
          variant="primary"
          data-cursor="JOIN"
          className="relative z-10 text-center font-display text-sm font-extrabold uppercase leading-tight tracking-wide md:text-base"
          style={{ width: 'clamp(8.5rem, 32vw, 12rem)', aspectRatio: '1', borderRadius: 9999, padding: '0 0.75rem' }}
        >
          Join the club
        </MagneticButton>
      </div>
    </section>
  );
}

export default JoinCTA;
