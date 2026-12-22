import '@/styles/hero-lite.css';
// Hero (§4.2): lazy 3D aura core behind an HTML overlay. Overlay is real DOM text/links;
// the canvas is aria-hidden. eventSource = section so hover/click reach the sphere through the overlay.
import { lazy, Suspense, useCallback, useRef, useState } from 'react';
import { ClubWordmark } from '@/components/ui/ClubWordmark';
import { MagneticButton } from '@/components/ui/MagneticButton';
import { SceneBoundary } from '@/components/ui/SceneBoundary';
import { SplitText } from '@/components/ui/SplitText';
import { club } from '@/config/club.config';
import { detectWebGL } from '@/hooks/useQualityTier';
import { fxHero, isMobileTier, useBreathe, useHeroCinematic } from '@/motion';
import { useAppStore } from '@/store/useAppStore';
import type { HeroSceneHandle } from '@/three/scenes/HeroScene';

const HeroScene = lazy(() => import('@/three/scenes/HeroScene'));

/**
 * CSS stand-in (loading / no WebGL / error). Mirrors three/scenes/HeroScene `HeroFallback`.
 * HANDOFF: importing that named export statically would pull the whole three chunk into the entry,
 * so it is duplicated here until it lives in a three-free module.
 */
const SHARDS = Array.from({ length: 12 }, (_, i) => ({ x: `${6 + ((i * 37) % 88)}%`, d: `${7 + (i % 5) * 1.6}s`, delay: `${-(i * 0.9)}s`, s: 0.7 + (i % 4) * 0.25, dx: `${((i % 3) - 1) * 28}px`, c2: i % 3 === 0 }));
const STREAKS = [{ y: '22%', delay: '0s' }, { y: '46%', delay: '-1.8s' }, { y: '60%', delay: '-3.2s' }];

/** Phone hero background: pure CSS (transform/opacity only), so it stays smooth without WebGL. */
function HeroPhoneBg() {
  return (
    <div aria-hidden className="hl pointer-events-none">
      <div className="hl-sweep" />
      <div className="hl-floor"><div className="hl-grid" /></div>
      <div className="hl-orb" />
      <div className="hl-ringwrap"><div className="hl-ring hl-r3" /><div className="hl-ring hl-r2" /><div className="hl-ring hl-r1" /></div>
      {STREAKS.map((t) => <div key={t.y} className="hl-streak" style={{ ['--y' as string]: t.y, ['--delay' as string]: t.delay }} />)}
      {SHARDS.map((h, i) => (
        <div key={i} className={`hl-shard${h.c2 ? ' c2' : ''}`} style={{ ['--x' as string]: h.x, ['--d' as string]: h.d, ['--delay' as string]: h.delay, ['--s' as string]: h.s, ['--dx' as string]: h.dx }} />
      ))}
    </div>
  );
}

function HeroFallbackCSS() {
  const orb = useRef<HTMLDivElement>(null);
  useBreathe(orb);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        ref={orb}
        className="absolute left-1/2 top-[34%] h-[min(70vw,28rem)] w-[min(70vw,28rem)] -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl"
        style={{
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--aura-2) 55%, transparent), color-mix(in srgb, var(--aura-1) 40%, transparent) 45%, transparent 70%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(ellipse at 50% 100%, color-mix(in srgb, var(--aura-3) 18%, transparent), transparent 55%)' }}
      />
    </div>
  );
}

/** Phones/touch get the CSS hero (no live WebGL scene): the 3D scene is the single most expensive thing on the page. */
const TOUCH = typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);

export function Hero() {
  const webglOk = useAppStore((s) => s.webglOk);
  const setWebglOk = useAppStore((s) => s.setWebglOk);
  const loaderDone = useAppStore((s) => s.loaderDone);
  const [section, setSection] = useState<HTMLElement | null>(null);
  const [ready, setReady] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const runwayRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HeroSceneHandle>(null);

  const setSectionEl = useCallback((el: HTMLElement | null) => {
    sectionRef.current = el;
    setSection(el);
    if (el && !detectWebGL()) setWebglOk(false);
  }, [setWebglOk]);

  useHeroCinematic(runwayRef, sectionRef, sceneRef, overlayRef);
  const runway = (isMobileTier() ? fxHero.pinVh.mobile : fxHero.pinVh.desktop) + 1;

  const fallback = TOUCH ? <HeroPhoneBg /> : <HeroFallbackCSS />;

  return (
    <div ref={runwayRef} data-hero-pin className="hero-pin" style={{ ['--hero-runway' as string]: runway }}>
    <section
      ref={setSectionEl}
      aria-labelledby="hero-title"
      className="hero-stick flex flex-col justify-end overflow-hidden px-5 pb-24 pt-28 md:justify-center md:px-10 md:pb-28"
    >
      <div data-hero="scene" className="absolute inset-0" aria-hidden="true">
        {section && webglOk && !TOUCH ? (
          <SceneBoundary fallback={fallback}>
            <Suspense fallback={fallback}>
              <HeroScene ref={sceneRef} className="absolute inset-0" eventSource={section} />
            </Suspense>
          </SceneBoundary>
        ) : (
          fallback
        )}
      </div>
      <div data-hero="glow" aria-hidden className="hero-glow" />
      <div aria-hidden className="hero-rings">
        <div data-hero="ring" data-depth="1" className="hero-ring" />
        <div data-hero="ring" data-depth="2" className="hero-ring hero-ring--b" />
        <div data-hero="ring" data-depth="3" className="hero-ring hero-ring--c" />
        <div data-hero="orbit" className="hero-orbit">
          <i /><i /><i />
        </div>
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-void-fade" />

      <div ref={overlayRef} className="pointer-events-none relative z-10 mx-auto flex w-full max-w-7xl flex-col items-center text-center">
        <div data-hero="mark" aria-hidden className="pointer-events-auto mb-5 md:mb-7">
          <ClubWordmark text="short" crestSize={72} wordClassName="wm-hero" className="!gap-4" />
        </div>
        <h1
          id="hero-title"
          aria-label={club.name}
          className="aura-headline aura-headline--split max-w-full font-display"
          data-text={club.name}
          data-ready={ready}
          style={{ fontSize: 'clamp(1.25rem, 5.2vw, 4.5rem)', lineHeight: 0.98 }}
        >
          <SplitText text={club.name} gradient trigger={loaderDone ? 'mount' : 'manual'} delay={0.15} onDone={() => setReady(true)} />
        </h1>
        <p data-hero="tagline" className="mt-5 max-w-xl text-base text-text-mid md:text-lg">{club.tagline}</p>
        <div data-hero="cta" className="pointer-events-auto mt-8 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row">
          <MagneticButton to="/squad" variant="primary" className="w-full sm:w-auto" data-cursor="VIEW">
            Meet the Squad
          </MagneticButton>
          <MagneticButton to="/join" variant="ghost" className="w-full sm:w-auto" data-cursor="VIEW">
            Join Us
          </MagneticButton>
        </div>
      </div>

      <div data-hero="hint" className="pointer-events-none absolute bottom-6 left-1/2 z-10 -translate-x-1/2" aria-hidden>
        <span className="relative block h-10 w-6 rounded-full border border-white/30">
          <span className="absolute left-1/2 top-2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-aura-2" style={{ animation: 'scroll-dot 1.8s var(--ease-breathe) infinite' }} />
        </span>
      </div>
    </section>
    </div>
  );
}

export default Hero;
