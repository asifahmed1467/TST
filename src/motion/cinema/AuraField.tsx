// Global aura field: rising golden embers + pulsing halo rings on a single lightweight 2D canvas.
// Fixed behind all content (z -1, after the WebGL world). Pauses when the tab is hidden; static when reduced motion.
import { useEffect, useRef } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface Ember { x: number; y: number; r: number; v: number; sway: number; ph: number; hue: number; life: number }

export function AuraField() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    let w = 0, h = 0, raf = 0, last = performance.now(), t = 0;
    const small = window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;
    const dpr = small ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    const N = reduced ? 0 : small ? 12 : 80;
    // Pre-rendered glow sprites (one per hue): drawImage is far cheaper than a new radial gradient per particle per frame.
    const sprites = new Map<number, HTMLCanvasElement>();
    for (const hue of [42, 190, 350]) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d')!; const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, `hsla(${hue},100%,72%,1)`); gr.addColorStop(0.3, `hsla(${hue},100%,55%,.4)`); gr.addColorStop(1, `hsla(${hue},100%,50%,0)`);
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); sprites.set(hue, c);
    }
    const mk = (spawn = false): Ember => ({
      x: Math.random() * w, y: spawn ? Math.random() * h : h + 10, r: 0.8 + Math.random() * 2.4,
      v: 14 + Math.random() * 38, sway: 8 + Math.random() * 26, ph: Math.random() * 6.28,
      hue: Math.random() < 0.72 ? 42 : Math.random() < 0.5 ? 190 : 350, life: 0.4 + Math.random() * 0.6,
    });
    let embers: Ember[] = [];
    const ptr = { x: -999, y: -999 };
    const bursts: { x: number; y: number; vx: number; vy: number; a: number }[] = [];
    const onMove = (e: PointerEvent) => { ptr.x = e.clientX; ptr.y = e.clientY; };
    const onDown = (e: PointerEvent) => { if (reduced) return; for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, s = 80 + Math.random() * 220; bursts.push({ x: e.clientX, y: e.clientY, vx: Math.cos(a) * s, vy: Math.sin(a) * s, a: 1 }); } };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    const resize = () => {
      // Phones fire `resize` whenever the address bar slides in/out (height only). Re-allocating the canvas then
      // clears it for a frame (a visible blink) and reshuffles every ember. Only react to real size changes.
      if (w && small && window.innerWidth === w && Math.abs(window.innerHeight - h) < 160 && window.innerHeight <= h + 160) return;
      w = window.innerWidth; h = Math.max(window.innerHeight, small ? Math.round(window.screen.height * 0.9) : 0);
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      embers = Array.from({ length: N }, () => mk(true));
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; t += dt;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      // breathing halo rings from the bottom centre
      for (let i = 0; i < (small ? 0 : 3); i++) {
        const k = ((t * 0.12 + i / 3) % 1), rad = k * Math.max(w, h) * 0.9;
        const g = ctx.createRadialGradient(w / 2, h * 1.05, rad * 0.86, w / 2, h * 1.05, rad);
        g.addColorStop(0, 'rgba(255,183,3,0)'); g.addColorStop(0.9, `rgba(255,183,3,${0.07 * (1 - k)})`); g.addColorStop(1, 'rgba(255,183,3,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      for (const e of embers) {
        e.y -= e.v * dt; e.ph += dt * 1.4;
        let x = e.x + Math.sin(e.ph) * e.sway;
        const dx = x - ptr.x, dy = e.y - ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < 22500) { const f = (1 - Math.sqrt(d2) / 150) * 60 * dt; e.x += (dx / (Math.sqrt(d2) || 1)) * f * 3; e.y += (dy / (Math.sqrt(d2) || 1)) * f; x = e.x + Math.sin(e.ph) * e.sway; }
        if (e.y < -10) Object.assign(e, mk());
        const fade = Math.min(1, e.y / (h * 0.25)) * e.life;
        ctx.globalAlpha = Math.max(0, fade);
        const sz = e.r * 12;
        ctx.drawImage(sprites.get(e.hue)!, x - sz / 2, e.y - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.96; b.vy *= 0.96; b.a -= dt * 1.2;
        if (b.a <= 0) { bursts.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(255,214,90,${b.a})`; ctx.beginPath(); ctx.arc(b.x, b.y, 2.2 * b.a + 0.5, 0, 6.2832); ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    const onVis = () => { cancelAnimationFrame(raf); if (!document.hidden && !reduced) { last = performance.now(); raf = requestAnimationFrame(draw); } };
    document.addEventListener('visibilitychange', onVis);
    if (!reduced) raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerdown', onDown); document.removeEventListener('visibilitychange', onVis); };
  }, [reduced]);

  return <canvas ref={ref} aria-hidden="true" style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: -1, pointerEvents: 'none' }} />;
}

export default AuraField;
