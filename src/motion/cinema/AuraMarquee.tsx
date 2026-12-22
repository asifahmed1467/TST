// Velocity marquee: club name + player names in two counter-running rows. Scrolling pushes the rows
// faster in the scroll direction and skews them by scroll velocity (heavy, eased - never snappy).
// Mobile tier: one row, lower gain, smaller skew. Reduced motion: static centred line, no loop.
// Off-screen: the loop is paused (gateLoop) and the velocity trigger only runs while in range.
import { useEffect, useMemo, useRef } from 'react';
import { club } from '@/config/club.config';
import { getAllPlayers } from '@/data/selectors';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { gsap, ScrollTrigger } from '../gsapSetup';
import { isMobileTier } from '../device';
import { gateLoop } from '../primitives/idle';
import { dur, ease, easeLoop, fxCinema } from '../tokens';

const DOT = '✦';

function Row({ items, outline, rowRef, trackRef }: { items: string[]; outline: boolean; rowRef: (n: HTMLDivElement | null) => void; trackRef: (n: HTMLDivElement | null) => void }) {
  const text = (copy: number) => (
    <div key={copy} aria-hidden="true" style={{ display: 'flex', flex: '0 0 auto', alignItems: 'center', whiteSpace: 'nowrap' }}>
      {items.map((t, i) => (
        <span key={`${copy}-${i}`} style={{ display: 'inline-flex', alignItems: 'center' }}>
          <span
            style={
              outline
                ? { WebkitTextStroke: '1px color-mix(in srgb, var(--aura-2) 70%, transparent)', color: 'transparent', textShadow: '0 0 28px color-mix(in srgb, var(--aura-1) 45%, transparent)' }
                : { backgroundImage: 'var(--grad-plasma, linear-gradient(135deg, var(--aura-1), var(--aura-2)))', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }
            }
          >
            {t}
          </span>
          <span style={{ margin: '0 0.9em', fontSize: '0.45em', color: 'var(--aura-2)', opacity: 0.8 }}>{DOT}</span>
        </span>
      ))}
    </div>
  );
  return (
    <div ref={rowRef} style={{ display: 'block', willChange: 'auto' }}>
      <div ref={trackRef} style={{ display: 'flex', width: 'max-content' }}>
        {text(0)}
        {text(1)}
      </div>
    </div>
  );
}

export function AuraMarquee({ className = '' }: { className?: string }) {
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const rows = useRef<HTMLDivElement[]>([]);
  const tracks = useRef<HTMLDivElement[]>([]);

  const names = useMemo(() => {
    const p = getAllPlayers().map((x) => x.name.toUpperCase());
    return p.length ? p : [];
  }, []);
  const clubName = club.name.toUpperCase();
  const rowA = useMemo(() => [clubName, ...names.slice(0, 8)], [clubName, names]);
  const rowB = useMemo(() => (names.length ? [...names.slice().reverse(), clubName] : [clubName, club.tagline.toUpperCase()]), [clubName, names]);

  useEffect(() => {
    const host = root.current;
    const rs = rows.current.filter(Boolean);
    const ts = tracks.current.filter(Boolean);
    if (!host || !ts.length || reduced) return;
    const mobile = isMobileTier();
    const m = fxCinema.marquee;
    const tweens: gsap.core.Tween[] = [];
    const undo: Array<() => void> = [];
    ts.forEach((t, i) => {
      const dir = i % 2 === 0 ? -1 : 1;
      gsap.set(t, { xPercent: dir === 1 ? -50 : 0 });
      const tw = gsap.to(t, { xPercent: dir === 1 ? 0 : -50, duration: m.period * (1 + i * m.rowGap), ease: easeLoop, repeat: -1 });
      tweens.push(tw);
      undo.push(gateLoop(host, [tw]));
    });
    const skewTo = rs.map((r) => gsap.quickTo(r, 'skewX', { duration: dur.ui, ease: ease.aura }));
    const proxy = { v: 0 };
    const velTo = gsap.quickTo(proxy, 'v', {
      duration: dur.ui,
      ease: ease.aura,
      onUpdate: () => {
        const gain = (mobile ? 0.6 : 1) * m.velocityGain;
        const boost = 1 + Math.min(Math.abs(proxy.v) * gain, 5);
        tweens.forEach((tw) => tw.timeScale(boost));
        const cap = mobile ? m.skewMax * 0.6 : m.skewMax;
        const sk = Math.max(-cap, Math.min(cap, (proxy.v / 1000) * m.skewPer1000));
        skewTo.forEach((q) => q(-sk));
      },
    });
    const st = ScrollTrigger.create({
      trigger: host,
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: (self) => velTo(self.getVelocity()),
      onLeave: () => velTo(0),
      onLeaveBack: () => velTo(0),
    });
    return () => {
      st.kill();
      undo.forEach((u) => u());
      gsap.killTweensOf([...ts, ...rs, proxy]);
      tweens.forEach((t) => t.kill());
      gsap.set([...ts, ...rs], { clearProps: 'transform' });
    };
  }, [reduced]);

  const mobile = typeof window !== 'undefined' && isMobileTier();
  const setRow = (i: number) => (n: HTMLDivElement | null) => {
    if (n) rows.current[i] = n;
  };
  const setTrack = (i: number) => (n: HTMLDivElement | null) => {
    if (n) tracks.current[i] = n;
  };

  return (
    <div
      ref={root}
      aria-hidden="true"
      data-aura-skip
      data-no-tilt
      className={className}
      style={{ position: 'relative', overflow: 'hidden', padding: 'clamp(1.5rem, 4vw, 3.5rem) 0', userSelect: 'none', contain: 'layout paint' }}
    >
      <div style={{ font: '800 clamp(2rem, 7vw, 5.5rem)/1 Unbounded, sans-serif', letterSpacing: '-0.02em', textTransform: 'uppercase' }}>
        <Row items={rowA} outline rowRef={setRow(0)} trackRef={setTrack(0)} />
      </div>
      {!mobile && (
        <div style={{ marginTop: '0.5rem', font: '800 clamp(1.3rem, 4vw, 3rem)/1.1 Unbounded, sans-serif', letterSpacing: '-0.01em', textTransform: 'uppercase', opacity: 0.9 }}>
          <Row items={rowB} outline={false} rowRef={setRow(1)} trackRef={setTrack(1)} />
        </div>
      )}
    </div>
  );
}

export default AuraMarquee;
