// ScrollWorld - ONE fixed, full-viewport, pointer-events-none WebGL background driven by whole-page scroll.
// A flight through an aura tunnel: flat glowing rings, energy streaks + shards and depth-layered dust fly past
// the camera; dolly = scroll distance, slow roll, FOV punch + streak stretch from scroll velocity, colour walks
// violet -> cyan -> magenta -> gold with progress. A radial nebula in the base shader means it is never black.
//
// Cost model: 4 draw calls (bg triangle, instanced rings, instanced streaks, one Points), no post-FX, tiny DPR
// (0.4..0.75 desktop, CSS-upscaled soft nebula). All motion is GPU-side from uTime/uTravel/uProgress/uVel uniforms.
// ONE rAF loop (R3F frameloop="never"): real delta, renders every display frame (never frozen: ambient drift is
// time-based), exponential damping for scroll, scroll read from the shared Lenis-driven store (no layout reads).
// A foreground scene canvas (hero / squad ring) cross-fades this canvas out (opacity), pauses once invisible and
// resumes before fading back in. Governor lowers resolution only, never fps. Hidden tab: loop stopped.
// Reduced motion / no WebGL: renders nothing (the CSS background takes over).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, PerspectiveCamera, PlaneGeometry, Points, RingGeometry, ShaderMaterial,
} from 'three';
import type { IUniform } from 'three';
import { palette } from '@/motion/palette';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useEffectiveQuality } from '@/store/useAppStore';
import type { QualityTier } from '@/store/useAppStore';
import { createAuraUniforms } from '../uniforms';
import { worldShaders } from '../shaders/world';
import { isMobileDevice } from '../utils/perf';
import { SceneBoundary, getForegroundShare, subscribeForeground, webglAvailable } from '../utils/sceneSupport';
import { fpsEnabled } from '../utils/fpsMeter';
import { createWorldScroll } from '../utils/worldScroll';

const DEPTH = 46;
const TRAVEL_PER_SCREEN = 6.5;
const FADE_MS = 650;

interface Budget { rings: number; streaks: number; dust: number; noise: boolean }
const BUDGET: Record<QualityTier, [Budget, Budget]> = {
  // [desktop, mobile]; mobile dust <= 1.4k (spec: <= ~2k particles on phones)
  high: [{ rings: 24, streaks: 200, dust: 2200, noise: true }, { rings: 16, streaks: 100, dust: 1200, noise: true }],
  medium: [{ rings: 18, streaks: 150, dust: 1500, noise: true }, { rings: 12, streaks: 80, dust: 900, noise: true }],
  low: [{ rings: 12, streaks: 90, dust: 700, noise: false }, { rings: 8, streaks: 50, dust: 500, noise: false }],
};

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const damp = (cur: number, target: number, rate: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

function instanced(base: BufferGeometry, count: number, seeds: Float32Array): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.getAttribute('position'));
  if (base.getAttribute('uv')) g.setAttribute('uv', base.getAttribute('uv'));
  g.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
  g.instanceCount = count;
  return g;
}

function World({ tier, mobile, fadeRef }: { tier: QualityTier; mobile: boolean; fadeRef: RefObject<HTMLDivElement> }) {
  const budget = BUDGET[tier][mobile ? 1 : 0];

  const shared = useMemo(() => {
    const u = createAuraUniforms(palette.aura3); // uAuraA violet, uAuraB cyan, uAccent magenta
    return {
      ...u,
      uGold: { value: new Color(palette.legend) } as IUniform<Color>,
      uVoid: { value: new Color(palette.void2) } as IUniform<Color>,
      uProgress: { value: 0 } as IUniform<number>,
      uTravel: { value: 0 } as IUniform<number>,
      uVel: { value: 0 } as IUniform<number>,
      uDepth: { value: DEPTH } as IUniform<number>,
      uRadius: { value: 3 } as IUniform<number>,
      uAspect: { value: 1 } as IUniform<number>,
      uRoll: { value: 0 } as IUniform<number>,
      uPixelRatio: { value: 1 } as IUniform<number>,
      uSize: { value: mobile ? 2.6 : 2.2 } as IUniform<number>,
      uDetail: { value: budget.noise ? 1 : 0 } as IUniform<number>,
    };
  }, [mobile, budget.noise]);

  const objs = useMemo(() => {
    const r = rng(0x5c01d);
    const mk = (src: { vert: string; frag: string }, additive: boolean): ShaderMaterial =>
      new ShaderMaterial({
        vertexShader: src.vert,
        fragmentShader: src.frag,
        uniforms: shared as unknown as Record<string, IUniform>,
        transparent: additive,
        depthWrite: false,
        depthTest: false,
        ...(additive ? { blending: AdditiveBlending } : {}),
        side: DoubleSide,
      });

    // background triangle (clip space)
    const bgGeo = new BufferGeometry();
    bgGeo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const bgMat = mk(worldShaders.bg, false);
    const bg = new Mesh(bgGeo, bgMat);
    bg.frustumCulled = false;
    bg.renderOrder = -10;

    // rings
    const ringBase = new RingGeometry(0.9, 1, mobile ? 56 : 96, 1);
    const rs = new Float32Array(budget.rings * 4);
    for (let i = 0; i < budget.rings; i++) {
      rs[i * 4] = (i + r() * 0.5) / budget.rings;
      rs[i * 4 + 1] = r();
      rs[i * 4 + 2] = r();
      rs[i * 4 + 3] = r();
    }
    const ringGeo = instanced(ringBase, budget.rings, rs);
    const rings = new Mesh(ringGeo, mk(worldShaders.rings, true));
    rings.frustumCulled = false;
    rings.renderOrder = 1;

    // streaks + shards
    const planeBase = new PlaneGeometry(1, 1);
    const ss = new Float32Array(budget.streaks * 4);
    for (let i = 0; i < budget.streaks; i++) {
      ss[i * 4] = r();
      ss[i * 4 + 1] = r();
      ss[i * 4 + 2] = r();
      ss[i * 4 + 3] = r();
    }
    const streakGeo = instanced(planeBase, budget.streaks, ss);
    const streaks = new Mesh(streakGeo, mk(worldShaders.streaks, true));
    streaks.frustumCulled = false;
    streaks.renderOrder = 2;

    // dust
    const dustGeo = new BufferGeometry();
    const pos = new Float32Array(budget.dust * 3);
    const ds = new Float32Array(budget.dust * 4);
    for (let i = 0; i < budget.dust; i++) {
      const a = r() * Math.PI * 2;
      const rad = 0.12 + 0.88 * Math.sqrt(r());
      pos[i * 3] = Math.cos(a) * rad;
      pos[i * 3 + 1] = Math.sin(a) * rad;
      pos[i * 3 + 2] = r();
      ds[i * 4] = r();
      ds[i * 4 + 1] = r();
      ds[i * 4 + 2] = r();
      ds[i * 4 + 3] = r();
    }
    dustGeo.setAttribute('position', new BufferAttribute(pos, 3));
    dustGeo.setAttribute('aSeed', new BufferAttribute(ds, 4));
    const dust = new Points(dustGeo, mk(worldShaders.dust, true));
    dust.frustumCulled = false;
    dust.renderOrder = 3;

    const geos: BufferGeometry[] = [bgGeo, ringBase, ringGeo, planeBase, streakGeo, dustGeo];
    const mats: ShaderMaterial[] = [bgMat, rings.material as ShaderMaterial, streaks.material as ShaderMaterial, dust.material as ShaderMaterial];
    return { list: [bg, rings, streaks, dust], geos, mats };
  }, [shared, budget, mobile]);

  useEffect(() => () => {
    objs.geos.forEach((g) => g.dispose());
    objs.mats.forEach((m) => m.dispose());
  }, [objs]);

  // ---- scroll state (all damped frame-rate independently) ----
  const st = useRef({ p: 0, vel: 0, fov: 65, travel: 0, time: 0, aspect: 0 });
  const scroll = useMemo(() => createWorldScroll(), []);
  useEffect(() => () => scroll.dispose(), [scroll]);
  const get = useThree((s) => s.get);

  // ONE rAF loop owned here (R3F frameloop="never"): real delta, every display frame, no React state, no layout reads.
  useEffect(() => {
    const s = st.current;
    s.p = scroll.get();
    const fade = fadeRef.current;
    const metrics = fpsEnabled();
    const [dprMin, dprMax] = mobile ? [0.5, 0.85] : [0.4, 0.75];
    let raf = 0;
    let last = -1;
    let refresh = 16.7; // running estimate of the display's frame period (ms)
    let framesSince = 0; // frames since (re)start / dpr change: ignored by the governor while shaders compile / buffers realloc
    let wNum = 0, wSlow = 0, calm = 0, cooldown = 0;
    let alive = false;
    let wantShown = true; // false while a foreground scene canvas is up
    let hidden = document.hidden;
    let pauseT = 0;
    let fgT = 0;
    let shown = false;
    const mt = { frames: 0, time: 0, worst: 0, cpu: [] as number[] };

    const update = (dt: number) => {
      const { camera, size, gl } = get();
      const cam = camera as PerspectiveCamera;
      s.time += dt;
      const target = scroll.get();
      const prev = s.p;
      s.p = damp(s.p, target, 4.2, dt);
      const dp = s.p - prev;
      const screens = scroll.screens();
      s.vel = damp(s.vel, Math.max(-1, Math.min(1, (dp * screens) / dt / 3)), 6, dt);
      // ambient drift (dt * 0.9) keeps the world flying when scroll stops
      s.travel = (s.travel + dt * 0.9 + dp * screens * TRAVEL_PER_SCREEN + DEPTH * 1000) % (DEPTH * 1000);
      const aspect = size.width / Math.max(1, size.height);
      const abs = Math.abs(s.vel);
      const baseFov = aspect < 1 ? 76 : 62;
      s.fov = damp(s.fov, baseFov + abs * (aspect < 1 ? 16 : 14), 5, dt);
      if (Math.abs(cam.fov - s.fov) > 0.01 || cam.aspect !== aspect) {
        cam.fov = s.fov;
        cam.aspect = aspect;
        cam.updateProjectionMatrix();
      }
      const roll = s.p * 1.25 + Math.sin(s.time * 0.12) * 0.06 + s.vel * 0.1;
      cam.rotation.z = roll;
      cam.position.x = Math.sin(s.p * 6.0) * 0.35 + Math.sin(s.time * 0.2) * 0.1;
      cam.position.y = Math.cos(s.p * 4.5) * 0.25;
      shared.uTime.value = s.time;
      shared.uProgress.value = s.p;
      shared.uTravel.value = s.travel;
      shared.uVel.value = s.vel;
      shared.uCharge.value = abs;
      shared.uRadius.value = 3.1 * Math.min(1.15, Math.max(0.5, aspect * 1.15));
      shared.uAspect.value = aspect;
      shared.uRoll.value = roll;
      shared.uPixelRatio.value = gl.getPixelRatio();
    };

    // Governor: lowers RESOLUTION only (never the frame rate) when frames run long for a sustained window; recovers slowly.
    const govern = (delta: number, cpu: number) => {
      if (delta > 250) return;
      refresh = Math.min(delta, refresh + 0.02);
      refresh = Math.min(34, Math.max(4, refresh));
      if (++framesSince < 30) return;
      wNum++;
      if (delta > refresh * 1.4 + 1 || cpu > 8) wSlow++;
      if (cooldown > 0) cooldown--;
      if (wNum < 90) return;
      const frac = wSlow / wNum;
      wNum = 0; wSlow = 0;
      const { setDpr, viewport } = get();
      const cur = viewport.dpr;
      if (frac > 0.3 && cur > dprMin + 0.01) {
        setDpr(Math.max(dprMin, +(cur - 0.1).toFixed(2)));
        calm = 0; cooldown = 240; framesSince = 0;
      } else if (frac < 0.06) {
        if (++calm >= 8 && cooldown <= 0 && cur < dprMax - 0.01) {
          setDpr(Math.min(dprMax, +(cur + 0.05).toFixed(2)));
          calm = 0; framesSince = 0;
        }
      } else calm = 0;
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const t0 = performance.now();
      const delta = last < 0 ? refresh : now - last;
      last = now;
      const { gl, scene, camera } = get();
      update(Math.min(delta, 50) / 1000);
      gl.render(scene, camera);
      const cpu = performance.now() - t0;
      govern(delta, cpu);
      if (!shown && wantShown && framesSince >= 3) { shown = true; if (fade) fade.style.opacity = '1'; }
      if (metrics && delta < 250) {
        mt.frames++; mt.time += delta; mt.worst = Math.max(mt.worst, delta); mt.cpu.push(cpu);
        if (mt.time >= 5000) {
          const c = mt.cpu.slice().sort((a, b) => a - b);
          const w = window as unknown as { __AURA_FPS__?: Record<string, unknown> };
          (w.__AURA_FPS__ ??= {}).world = {
            avg: (mt.frames / mt.time) * 1000, min: 1000 / mt.worst, frames: mt.frames, seconds: mt.time / 1000,
            cpuP50: c[Math.floor(c.length * 0.5)], cpuP95: c[Math.floor(c.length * 0.95)], dpr: get().viewport.dpr,
          };
          mt.frames = 0; mt.time = 0; mt.worst = 0; mt.cpu = [];
        }
      }
    };
    const start = () => {
      if (alive || hidden) return;
      alive = true; last = -1; framesSince = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => { alive = false; cancelAnimationFrame(raf); };

    // cross-fade instead of hard suspend: fade out first, pause once invisible; resume BEFORE fading back in
    const sync = () => {
      window.clearTimeout(pauseT);
      if (wantShown) {
        start();
        if (shown && fade) fade.style.opacity = '1';
      } else {
        shown = false;
        if (fade) fade.style.opacity = '0';
        pauseT = window.setTimeout(() => { if (!wantShown) stop(); }, FADE_MS + 80);
      }
    };
    const applyShare = (share: number) => {
      const next = wantShown ? share <= 0.2 : share < 0.12;
      if (next === wantShown) { window.clearTimeout(fgT); return; }
      window.clearTimeout(fgT);
      fgT = window.setTimeout(() => { wantShown = next; sync(); }, 120); // debounce flapping
    };
    const onVis = () => {
      hidden = document.hidden;
      if (hidden) stop(); else if (wantShown || shown) start();
    };
    document.addEventListener('visibilitychange', onVis);
    const off = subscribeForeground(applyShare);
    wantShown = getForegroundShare() <= 0.2;
    if (wantShown) start(); else { if (fade) fade.style.opacity = '0'; }
    return () => {
      stop();
      off();
      document.removeEventListener('visibilitychange', onVis);
      window.clearTimeout(pauseT);
      window.clearTimeout(fgT);
    };
  }, [get, mobile, scroll, shared, fadeRef]);

  return <>{objs.list.map((o) => <primitive key={o.uuid} object={o} />)}</>;
}

function ScrollWorldInner() {
  const tier = useEffectiveQuality();
  const mobile = useMemo(() => isMobileDevice(), []);
  const fadeRef = useRef<HTMLDivElement>(null);
  // soft nebula: render small, CSS upscales. The in-loop governor moves this within [min, max] (resolution only).
  const dpr = mobile ? 0.75 : 0.6;
  return (
    <div
      aria-hidden="true"
      data-scroll-world=""
      style={{
        position: 'fixed', left: 0, top: 0, width: '100%', height: '100lvh', zIndex: -1,
        pointerEvents: 'none', contain: 'strict', background: palette.void2,
      }}
    >
      {/* opacity-only cross-fade (compositor); starts at 0 and fades in after the first frames are drawn */}
      <div ref={fadeRef} style={{ position: 'absolute', inset: 0, opacity: 0, transition: `opacity ${FADE_MS}ms ease`, willChange: 'opacity' }}>
        <SceneBoundary fallback={null}>
          <Canvas
            frameloop="never"
            dpr={dpr}
            camera={{ position: [0, 0, 0], fov: 70, near: 0.1, far: DEPTH + 8 }}
            gl={{ antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false }}
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
            events={undefined}
          >
            <World tier={tier} mobile={mobile} fadeRef={fadeRef} />
          </Canvas>
        </SceneBoundary>
      </div>
    </div>
  );
}

export default function ScrollWorld() {
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);
  const supported = useMemo(() => webglAvailable(), []);
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (n: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setReady(true), { timeout: 1500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(() => setReady(true), 600);
    return () => window.clearTimeout(t);
  }, []);
  if (reduced || !supported || !ready) return null;
  return <ScrollWorldInner />;
}
