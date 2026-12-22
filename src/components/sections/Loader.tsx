// Intro loader (§4.1): ring draws (stroke-dashoffset) while a mono counter tracks REAL asset
// progress -> ring collapses to a dot -> dot bursts into particles -> 80ms flash -> reveal.
// Shows once per session, skippable, aria-hidden, never blocks the page for long.
import { useEffect, useRef, useState } from 'react';
import { club } from '@/config/club.config';
import { getLenis } from '@/hooks/useLenis';
import { getReducedMotion } from '@/hooks/useReducedMotion';
import { playSound } from '@/lib/audio';
import { trackAssetProgress } from '@/motion/assetProgress';
import { gsap } from '@/motion/gsapSetup';
import { palette } from '@/motion/palette';
import { isMobileTier } from '@/motion/device';
import { dur, durFx, ease, fx, fxLoader, stagger } from '@/motion/tokens';
import { useAppStore } from '@/store/useAppStore';

const R = fxLoader.ringRadius;
const CIRC = 2 * Math.PI * R;
const NAME = Array.from(club.name.toUpperCase());
const LIT_MIN = 0.14; // resting opacity of an unlit letter

function shouldSkip(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    if (sessionStorage.getItem(fxLoader.storageKey)) return true;
  } catch {
    /* storage blocked: show anyway */
  }
  // Automated test runners should not wait on the intro.
  return !!navigator.webdriver;
}

export function Loader() {
  const [show] = useState(() => !shouldSkip());
  const setLoaderDone = useAppStore((s) => s.setLoaderDone);
  const [gone, setGone] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const burst = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const bg = useRef<HTMLDivElement>(null);
  const letters = useRef<HTMLSpanElement[]>([]);

  useEffect(() => {
    if (!show) {
      setLoaderDone(true);
      return;
    }
    const reduced = getReducedMotion();
    const lenis = getLenis();
    lenis?.stop();
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';

    const shown = { v: 0 }; // displayed 0..1
    let real = 0;
    let finished = false;
    let started = false;
    let tl: gsap.core.Timeline | null = null;
    let capId = 0;

    const paint = () => {
      const p = shown.v;
      if (ring.current) ring.current.style.strokeDashoffset = String(CIRC * (1 - p));
      if (count.current) count.current.textContent = String(Math.round(p * 100)).padStart(3, '0');
      // The club name ignites letter by letter, tied to the same real progress as the ring.
      const ls = letters.current;
      const n = ls.length;
      for (let i = 0; i < n; i++) {
        const lit = Math.min(1, Math.max(0, p * (n + 3) - i));
        const el = ls[i];
        if (el) el.style.opacity = String(LIT_MIN + (1 - LIT_MIN) * lit);
      }
    };
    paint();

    const teardown = () => {
      html.style.overflow = prevOverflow;
      lenis?.start();
      try {
        sessionStorage.setItem(fxLoader.storageKey, '1');
      } catch {
        /* ignore */
      }
      setLoaderDone(true);
      setGone(true);
    };

    const reveal = (fast: boolean) => {
      if (finished) return;
      finished = true;
      tl?.kill();
      gsap.killTweensOf(shown);
      const el = root.current;
      if (!el) return teardown();
      if (reduced || fast) {
        setLoaderDone(true);
        gsap.to(el, { opacity: 0, duration: reduced ? fx.reducedFade : dur.ui, ease: ease.aura, onComplete: teardown });
        return;
      }
      shown.v = 1;
      paint();
      const sparks = burst.current ? Array.from(burst.current.children) : [];
      const ls = letters.current.filter(Boolean);
      const t = gsap.timeline({ onComplete: teardown });
      tl = t;
      // 0. the name flares to full brightness, then lifts away letter by letter
      t.to(ls, { opacity: 1, filter: `brightness(${fx.ignite.peak})`, duration: dur.micro, ease: ease.aura, stagger: stagger.letters }, 0).to(
        ls,
        { y: -fx.ignite.y, opacity: 0, filter: `blur(${fx.ignite.blurPx / 2}px)`, duration: dur.ui, ease: ease.glide, stagger: stagger.letters },
        dur.micro,
      );
      // 1. collapse ring -> dot
      t.to(svg.current, { scale: 0.06, opacity: 0, duration: dur.ui, ease: ease.glide }, 0)
        .to(count.current, { opacity: 0, duration: dur.micro, ease: ease.aura }, 0)
        .fromTo(dot.current, { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: dur.ui, ease: ease.glide }, 0)
        // 2. dot explodes into particles
        .add(() => playSound('boom'), dur.ui)
        .to(dot.current, { scale: 5, opacity: 0, duration: dur.reveal, ease: ease.surge }, dur.ui)
        .fromTo(
          sparks,
          { x: 0, y: 0, scale: 1, opacity: 1 },
          {
            x: (i: number) => Math.cos((i / sparks.length) * Math.PI * 2 + i * 0.37) * (0.5 + ((i * 37) % 10) / 12) * window.innerWidth * (fxLoader.burstRadius / 100),
            y: (i: number) => Math.sin((i / sparks.length) * Math.PI * 2 + i * 0.37) * (0.5 + ((i * 37) % 10) / 12) * window.innerWidth * (fxLoader.burstRadius / 100),
            scale: 0.2,
            opacity: 0,
            duration: dur.reveal,
            ease: ease.surge,
          },
          dur.ui,
        )
        // 3. 80ms white flash (aura-tinted white, never flat)
        .to(flash.current, { opacity: 1, duration: durFx.loaderFlash / 2, ease: ease.aura }, dur.ui)
        .add(() => setLoaderDone(true), dur.ui + durFx.loaderFlash / 2)
        .to(flash.current, { opacity: 0, duration: durFx.loaderFlash, ease: ease.aura }, dur.ui + durFx.loaderFlash / 2)
        // 4. reveal: void fades away
        .to(bg.current, { opacity: 0, duration: dur.reveal, ease: ease.aura }, dur.ui + durFx.loaderFlash / 2);
    };

    const tryFinish = () => {
      if (finished) return;
      if (real >= 1 && shown.v >= 0.999) reveal(false);
    };

    const chase = () => {
      // Displayed progress follows real progress, never faster than minRamp.
      gsap.to(shown, {
        v: real,
        duration: Math.max(dur.micro, (real - shown.v) * fxLoader.minRamp),
        ease: ease.aura,
        overwrite: true,
        onUpdate: paint,
        onComplete: tryFinish,
      });
    };

    const stop = trackAssetProgress(
      (p) => {
        real = p;
        started = true;
        if (reduced) {
          shown.v = p;
          paint();
          if (p >= 1) reveal(false);
        } else chase();
      },
      { preloadScene: window.location.pathname === '/' },
    );
    capId = window.setTimeout(() => {
      real = 1;
      if (started && !reduced) chase();
      else reveal(false);
    }, fxLoader.hardCap * 1000);

    const skip = () => reveal(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') skip();
    };
    const el = root.current;
    el?.addEventListener('pointerdown', skip);
    window.addEventListener('keydown', onKey);

    return () => {
      stop();
      window.clearTimeout(capId);
      el?.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', onKey);
      tl?.kill();
      gsap.killTweensOf(shown);
      html.style.overflow = prevOverflow;
      if (!finished) lenis?.start();
    };
  }, [show, setLoaderDone]);

  if (!show || gone) return null;

  const sparks = Array.from({ length: isMobileTier() ? Math.round(fxLoader.particles / 2) : fxLoader.particles }, (_, i) => i);
  const sparkColors = [palette.aura1, palette.aura2, palette.aura3];

  return (
    <div
      ref={root}
      aria-hidden="true"
      data-cursor="SKIP"
      className="fixed inset-0 z-[100] flex cursor-pointer items-center justify-center overflow-hidden"
      style={{ contain: 'strict' }}
    >
      <div ref={bg} className="absolute inset-0" style={{ background: `radial-gradient(ellipse at center, ${palette.void2}, ${palette.void})` }} />
      <div className="relative flex h-40 w-40 items-center justify-center md:h-56 md:w-56">
        <svg ref={svg} viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" style={{ transform: 'rotate(-90deg)', willChange: 'transform, opacity' }}>
          <defs>
            <linearGradient id="aura-loader-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={palette.aura1} />
              <stop offset="100%" stopColor={palette.aura2} />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r={R} fill="none" stroke={palette.aura1} strokeOpacity="0.12" strokeWidth="0.8" />
          <circle
            ref={ring}
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke="url(#aura-loader-grad)"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC}
            style={{ filter: `drop-shadow(0 0 3px ${palette.aura1})` }}
          />
        </svg>
        <span ref={count} className="relative font-mono text-2xl tabular-nums md:text-3xl" style={{ color: palette.textHi, textShadow: `0 0 14px ${palette.aura1}` }}>
          000
        </span>
        <div
          ref={dot}
          className="absolute left-1/2 top-1/2 -ml-1.5 -mt-1.5 h-3 w-3 rounded-full opacity-0"
          style={{ background: palette.textHi, boxShadow: `0 0 24px 6px ${palette.aura1}, 0 0 60px 16px ${palette.aura2}` }}
        />
        <div ref={burst} className="pointer-events-none absolute left-1/2 top-1/2">
          {sparks.map((i) => (
            <span
              key={i}
              className="absolute -ml-[2px] -mt-[2px] block h-1 w-1 rounded-full opacity-0"
              style={{ background: sparkColors[i % 3], boxShadow: `0 0 8px 1px ${sparkColors[i % 3]}`, willChange: 'transform, opacity' }}
            />
          ))}
        </div>
      </div>
      <p
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[calc(50%+6.5rem)] flex justify-center px-4 font-display text-[0.62rem] font-semibold uppercase tracking-[0.34em] sm:text-sm md:top-[calc(50%+9rem)] md:tracking-[0.5em]"
        style={{ color: palette.textHi, textShadow: `0 0 14px ${palette.aura1}, 0 0 36px ${palette.aura2}`, whiteSpace: 'nowrap' }}
      >
        {NAME.map((ch, i) => (
          <span
            key={i}
            ref={(n) => {
              if (n) letters.current[i] = n;
            }}
            style={{ display: 'inline-block', opacity: LIT_MIN, whiteSpace: 'pre', willChange: 'opacity' }}
          >
            {ch === ' ' ? '\u00a0' : ch}
          </span>
        ))}
      </p>
      <p className="pointer-events-none absolute inset-x-0 bottom-10 text-center font-mono text-[0.7rem] uppercase tracking-[0.4em]" style={{ color: palette.textHi, opacity: 0.6 }}>
        Tap to enter &middot; sound on
      </p>
      <div ref={flash} className="pointer-events-none absolute inset-0 opacity-0" style={{ background: palette.textHi }} />
    </div>
  );
}

export default Loader;
