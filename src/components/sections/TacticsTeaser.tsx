// Tactics Teaser (§4.7). CSS pitch is the fallback; the lazy R3F TacticsTeaserScene fades in over it.
import { lazy, Suspense, useRef, useState } from 'react';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { club } from '@/config/club.config';
import { formations } from '@/data/formations';
import { SceneBoundary } from '@/components/ui/SceneBoundary';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { dur, useBreathe } from '@/motion';
import { useAppStore } from '@/store/useAppStore';

const TacticsTeaserScene = lazy(() => import('@/three/scenes/TacticsTeaserScene'));

export function TacticsTeaser() {
  const formation = formations.find((f) => f.name === club.defaultFormation) ?? formations[0];
  const slots = formation?.slots ?? [];
  const webglOk = useAppStore((st) => st.webglOk);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const { ref: stage, inView } = useInViewOnce<HTMLDivElement>({ rootMargin: '200px 0px', threshold: 0 });
  const glow = useRef<HTMLDivElement>(null);
  const dots = useRef<HTMLElement[]>([]);
  useBreathe(glow);
  useBreathe(dots, { scale: 1.35 });

  return (
    <section id="tactics" aria-labelledby="tactics-title" className="section-pad relative">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <div className="flex flex-col items-start gap-5">
          <SectionHeading
            id="tactics-title"
            eyebrow="Tactics board"
            title="Shape the system"
            lead={`Our default ${club.defaultFormation}, plus four more. Swap formations, drag players into slots and share the lineup.`}
          />
          <MagneticButton to="/tactics" variant="primary">Open Tactics Board</MagneticButton>
        </div>

        <div ref={stage} className="teaser-pitch" style={{ boxShadow: 'var(--glow-soft)', ['--c' as string]: 'var(--aura-2)' }} aria-hidden="true">
          <div ref={glow} className="absolute inset-x-[10%] bottom-0 h-1/2 rounded-full blur-3xl" style={{ background: 'color-mix(in srgb, var(--aura-2) 30%, transparent)' }} />
          <div className="teaser-pitch__field transition-opacity" style={{ opacity: ready ? 0 : 1, transitionDuration: `${dur.reveal}s` }}>
            {slots.map((s, i) => (
              <span
                key={i}
                ref={(el) => {
                  if (el) dots.current[i] = el;
                }}
                className="teaser-dot"
                style={{ left: `${s.x * 100}%`, top: `${(1 - s.y) * 100}%` }}
              />
            ))}
          </div>
          {webglOk && !failed && inView && formation ? (
            <div className="absolute inset-0 transition-opacity" style={{ opacity: ready ? 1 : 0, transitionDuration: `${dur.reveal}s` }}>
              <SceneBoundary fallback={null} onError={() => setFailed(true)}>
                <Suspense fallback={null}>
                  <TacticsTeaserScene formation={formation} className="absolute inset-0" onReady={() => setReady(true)} />
                </Suspense>
              </SceneBoundary>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export default TacticsTeaser;
