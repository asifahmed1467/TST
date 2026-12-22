// Trophy Teaser (§4.8). CSS/SVG trophy is the fallback; the lazy R3F TrophyTeaserScene fades in over it.
import { lazy, Suspense, useRef, useState } from 'react';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { trophies } from '@/data/trophies';
import { SceneBoundary } from '@/components/ui/SceneBoundary';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { dur, fx, useBreathe, useOrbit } from '@/motion';
import { useAppStore } from '@/store/useAppStore';

const TrophyTeaserScene = lazy(() => import('@/three/scenes/TrophyTeaserScene'));

export function TrophyTeaser() {
  const total = trophies.length;
  const rays = useRef<HTMLDivElement>(null);
  const cup = useRef<HTMLDivElement>(null);
  const halo = useRef<HTMLDivElement>(null);
  const webglOk = useAppStore((st) => st.webglOk);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const { ref: stage, inView } = useInViewOnce<HTMLDivElement>({ rootMargin: '200px 0px', threshold: 0 });
  useOrbit(rays, { period: fx.orbit.slow });
  useBreathe(cup);
  useBreathe(halo);

  return (
    <section id="trophies" aria-labelledby="trophy-title" className="section-pad relative overflow-hidden">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <div ref={stage} className="teaser-trophy order-2 lg:order-1" aria-hidden="true" style={{ ['--c' as string]: 'var(--legend)' }}>
          <div
            ref={rays}
            className="absolute inset-[-10%] rounded-full opacity-40"
            style={{
              background:
                'repeating-conic-gradient(from 0deg, color-mix(in srgb, var(--legend) 28%, transparent) 0deg 6deg, transparent 6deg 24deg)',
              WebkitMaskImage: 'radial-gradient(circle, #000 0%, transparent 68%)',
              maskImage: 'radial-gradient(circle, #000 0%, transparent 68%)',
            }}
          />
          <div ref={halo} className="absolute inset-[18%] rounded-full blur-3xl" style={{ background: 'var(--grad-ember)', opacity: 0.45 }} />
          <div ref={cup} className="absolute inset-0 grid place-items-center transition-opacity" style={{ opacity: ready ? 0 : 1, transitionDuration: `${dur.reveal}s` }}>
            <svg viewBox="0 0 200 240" className="h-[78%] w-auto" style={{ filter: 'drop-shadow(0 0 18px color-mix(in srgb, var(--legend) 60%, transparent))' }}>
              <defs>
                <linearGradient id="cup-g" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="var(--legend)" />
                  <stop offset="0.55" stopColor="var(--aura-3)" />
                  <stop offset="1" stopColor="var(--legend)" />
                </linearGradient>
              </defs>
              <path d="M60 30h80v50c0 30-18 50-40 54-22-4-40-24-40-54z" fill="url(#cup-g)" />
              <path d="M60 44H38c0 30 12 46 30 50M140 44h22c0 30-12 46-30 50" fill="none" stroke="url(#cup-g)" strokeWidth="9" strokeLinecap="round" />
              <rect x="92" y="130" width="16" height="42" fill="url(#cup-g)" />
              <path d="M66 172h68l8 22H58z" fill="url(#cup-g)" />
              <rect x="50" y="198" width="100" height="16" rx="3" fill="var(--void-2)" stroke="var(--legend)" strokeOpacity="0.6" />
            </svg>
          </div>
          {webglOk && !failed && inView ? (
            <div className="absolute inset-0 transition-opacity" style={{ opacity: ready ? 1 : 0, transitionDuration: `${dur.reveal}s` }}>
              <SceneBoundary fallback={null} onError={() => setFailed(true)}>
                <Suspense fallback={null}>
                  <TrophyTeaserScene type={trophies[0]?.type ?? 'cup'} className="absolute inset-0" onReady={() => setReady(true)} />
                </Suspense>
              </SceneBoundary>
            </div>
          ) : null}
        </div>

        <div className="order-1 flex flex-col items-start gap-5 lg:order-2">
          <SectionHeading
            id="trophy-title"
            eyebrow="Trophy cabinet"
            title="Built to win"
            lead={total > 0 ? 'Every cup, medal and star the club has earned, on display.' : 'The cabinet is empty for now. The first piece of silverware goes here.'}
          />
          <p className="font-mono text-text-mid">
            <span className="text-5xl font-bold tabular-nums text-text-hi" style={{ textShadow: 'var(--glow-text)', ['--c' as string]: 'var(--legend)' }}>
              {String(total).padStart(2, '0')}
            </span>{' '}
            <span className="text-xs uppercase tracking-[0.18em]">{total === 1 ? 'trophy' : 'trophies'}</span>
          </p>
          <MagneticButton to="/trophies" variant="primary">Open the cabinet</MagneticButton>
        </div>
      </div>
    </section>
  );
}

export default TrophyTeaser;
