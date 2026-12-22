// Custom cursor (fine pointer only): dot + lerped ring, mix-blend difference.
// Hover any element carrying data-cursor="LABEL" (e.g. DRAG / VIEW / PLAY) and the ring grows
// and shows the label. Hidden on touch and under coarse pointers.
import { useEffect, useRef, useState } from 'react';
import { AuraAmbient } from '@/motion/cinema/AuraAmbient';
import { isFinePointer } from '@/motion/device';
import { palette } from '@/motion/palette';
import { dur, durFx, ease, fx, fxCinema } from '@/motion/tokens';
import { gsap } from '@/motion/gsapSetup';

const STYLE_ID = 'aura-cursor-style';
const CSS = `html.aura-cursor-on, html.aura-cursor-on * { cursor: none !important; }
html.aura-cursor-on input, html.aura-cursor-on textarea, html.aura-cursor-on select { cursor: text !important; }`;

function Cursor() {
  const [enabled, setEnabled] = useState(false);
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const trailRefs = useRef<HTMLDivElement[]>([]);

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const on = () => setEnabled(mq.matches && isFinePointer());
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const label = labelRef.current;
    const glow = glowRef.current;
    const trail = trailRefs.current.filter(Boolean);
    if (!dot || !ring || !label || !glow) return;

    if (!document.getElementById(STYLE_ID)) {
      const st = document.createElement('style');
      st.id = STYLE_ID;
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    document.documentElement.classList.add('aura-cursor-on');

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const pos = { rx: target.x, ry: target.y, dx: target.x, dy: target.y, gx: target.x, gy: target.y };
    const tpos = trail.map(() => ({ x: target.x, y: target.y }));
    let visible = false;
    let awake = false;

    const setDot = gsap.quickSetter(dot, 'css');
    const setRing = gsap.quickSetter(ring, 'css');
    const setLabel = gsap.quickSetter(label, 'css');
    const setGlow = gsap.quickSetter(glow, 'css');
    const setTrail = trail.map((t) => gsap.quickSetter(t, 'css'));

    // The ticker only runs while something is still moving: it sleeps once everything has settled
    // (zero per-frame work for an idle cursor) and wakes on the next pointer move.
    const tick = (_t: number, delta: number) => {
      const k = (l: number) => (reduced ? 1 : 1 - Math.pow(1 - l, (delta / 1000) * 60));
      pos.rx += (target.x - pos.rx) * k(fx.cursor.lerp);
      pos.ry += (target.y - pos.ry) * k(fx.cursor.lerp);
      pos.dx += (target.x - pos.dx) * k(fx.cursor.dotLerp);
      pos.dy += (target.y - pos.dy) * k(fx.cursor.dotLerp);
      pos.gx += (target.x - pos.gx) * k(fxCinema.trail.lerp);
      pos.gy += (target.y - pos.gy) * k(fxCinema.trail.lerp);
      setDot({ x: pos.dx, y: pos.dy });
      setRing({ x: pos.rx, y: pos.ry });
      setLabel({ x: pos.rx, y: pos.ry });
      setGlow({ x: pos.gx, y: pos.gy });
      let prevX = pos.gx;
      let prevY = pos.gy;
      let moving = Math.abs(target.x - pos.gx) + Math.abs(target.y - pos.gy) > 0.3;
      for (let i = 0; i < tpos.length; i++) {
        const p = tpos[i];
        // each trail point chases the one in front of it: a comet tail that follows the aura glow
        p.x += (prevX - p.x) * k(fxCinema.trail.trailLerp * (1 - i * 0.07));
        p.y += (prevY - p.y) * k(fxCinema.trail.trailLerp * (1 - i * 0.07));
        setTrail[i]({ x: p.x, y: p.y });
        prevX = p.x;
        prevY = p.y;
        if (Math.abs(p.x - prevX) + Math.abs(p.y - prevY) > 0.3 || Math.abs(target.x - p.x) + Math.abs(target.y - p.y) > 0.3) moving = true;
      }
      if (!moving && Math.abs(target.x - pos.rx) + Math.abs(target.y - pos.ry) < 0.3) {
        awake = false;
        gsap.ticker.remove(tick);
      }
    };
    const wake = () => {
      if (awake) return;
      awake = true;
      gsap.ticker.add(tick);
    };

    const show = (v: boolean) => {
      if (v === visible) return;
      visible = v;
      gsap.to([dot, ring, glow, ...trail], { opacity: v ? 1 : 0, duration: dur.micro, ease: ease.aura, overwrite: 'auto' });
    };

    let current = '';
    let lastTarget: Element | null = null;
    const setLabelText = (text: string) => {
      if (text === current) return;
      current = text;
      label.textContent = text;
      const has = text.length > 0;
      gsap.to(ring, { scale: has ? fx.cursor.ringHover * 1.3 : 1, duration: dur.ui, ease: ease.aura, overwrite: 'auto' });
      gsap.to(label, { opacity: has ? 1 : 0, duration: dur.micro, ease: ease.aura, overwrite: 'auto' });
      gsap.to(dot, { scale: has ? 0 : 1, duration: dur.micro, ease: ease.aura, overwrite: 'auto' });
    };
    const interactiveScale = (on: boolean) => {
      if (current) return;
      gsap.to(ring, { scale: on ? fx.cursor.ringHover : 1, duration: dur.ui, ease: ease.aura, overwrite: 'auto' });
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      target.x = e.clientX;
      target.y = e.clientY;
      if (!visible) {
        pos.rx = pos.dx = pos.gx = e.clientX;
        pos.ry = pos.dy = pos.gy = e.clientY;
        tpos.forEach((p) => {
          p.x = e.clientX;
          p.y = e.clientY;
        });
        show(true);
      }
      wake();
      // DOM walk only when the element under the pointer changes
      const t = e.target as Element | null;
      if (t === lastTarget) return;
      lastTarget = t;
      const el = t?.closest?.('[data-cursor]') as HTMLElement | null;
      const text = el?.dataset.cursor?.trim() ?? '';
      setLabelText(text);
      if (!text) {
        const hit = !!t?.closest?.('a,button,[role="button"],summary,label,select');
        interactiveScale(hit);
      }
    };
    const down = () => gsap.to(ring, { scale: current ? fx.cursor.ringHover * 1.3 * 0.8 : 0.8, duration: durFx.press, ease: ease.aura, overwrite: 'auto' });
    const up = () => gsap.to(ring, { scale: current ? fx.cursor.ringHover * 1.3 : 1, duration: dur.micro, ease: ease.aura, overwrite: 'auto' });
    const leave = () => show(false);

    gsap.set([dot, ring, glow, ...trail], { opacity: 0 });
    gsap.set(label, { opacity: 0 });
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      gsap.ticker.remove(tick);
      awake = false;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      document.documentElement.removeEventListener('pointerleave', leave);
      document.documentElement.classList.remove('aura-cursor-on');
      gsap.killTweensOf([dot, ring, label, glow, ...trail]);
    };
  }, [enabled]);

  if (!enabled) return null;

  const base = { position: 'fixed', left: 0, top: 0, pointerEvents: 'none', zIndex: 10000, willChange: 'transform' } as const;
  const t = fxCinema.trail;
  const soft = { position: 'fixed', left: 0, top: 0, pointerEvents: 'none', zIndex: 9990, willChange: 'transform, opacity' } as const;
  return (
    <div aria-hidden="true" data-aura-cursor>
      <div
        ref={glowRef}
        style={{ ...soft, width: t.glow, height: t.glow, marginLeft: -t.glow / 2, marginTop: -t.glow / 2, borderRadius: '50%', opacity: 0, background: `radial-gradient(circle, ${palette.aura1}${'66'} 0%, ${palette.aura2}22 38%, transparent 70%)` }}
      />
      {Array.from({ length: t.count }, (_, i) => {
        const size = Math.max(3, t.size - i * 1.2);
        return (
          <div
            key={i}
            ref={(n) => {
              if (n) trailRefs.current[i] = n;
            }}
            style={{ ...soft, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, borderRadius: '50%', opacity: 0, background: i % 2 ? palette.aura2 : palette.aura1, boxShadow: `0 0 10px ${palette.aura2}` }}
          />
        );
      })}
      <div
        ref={ringRef}
        style={{ ...base, width: fx.cursor.ring, height: fx.cursor.ring, marginLeft: -fx.cursor.ring / 2, marginTop: -fx.cursor.ring / 2, borderRadius: '50%', border: '1px solid #fff' }}
      />
      <div
        ref={dotRef}
        style={{ ...base, width: fx.cursor.dot, height: fx.cursor.dot, marginLeft: -fx.cursor.dot / 2, marginTop: -fx.cursor.dot / 2, borderRadius: '50%', background: '#fff' }}
      />
      <span
        ref={labelRef}
        style={{
          ...base,
          width: 0,
          height: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'visible',
          whiteSpace: 'nowrap',
          font: '600 10px/1 "JetBrains Mono", ui-monospace, monospace',
          letterSpacing: '0.14em',
          color: '#fff',
          textTransform: 'uppercase',
          textShadow: `0 0 8px ${palette.aura2}`,
        }}
      />
    </div>
  );
}

/** Cursor (desktop, fine pointer) + the global ambient layer (scroll progress, section flashes). */
export function CustomCursor() {
  return (
    <>
      <Cursor />
      <AuraAmbient />
    </>
  );
}

export default CustomCursor;
