// Personal 3D aura for ONE player profile. Everything is seeded from the player's own data:
//  - colours: tier colour + a hue shift from the name
//  - knot shape (p,q): from the name hash — every player gets a different "signature" knot
//  - orb turbulence: lower win rate = more turbulent, higher = calmer/larger
//  - particle count + glow: from matches played
// Scroll drives the camera orbit, the orb's morph, the knot's twist and a left/right drift (so text stays readable).
import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { SceneBoundary, webglAvailable } from '../utils/sceneSupport';

export interface AuraSeed { slug: string; tier: string; matches: number; winRate: number; overall: number }

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;} vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);} vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
 vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
 vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=mod289(i);
 vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
 float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
 vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
 vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
 vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
 vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
 vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
 return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}
`;

const CORE_V = `${NOISE}
uniform float uTime; uniform float uAmp; uniform float uMorph;
varying vec3 vNormal; varying vec3 vView; varying float vN;
void main(){
  float n = snoise(position * (1.3 + uMorph * 0.9) + vec3(0., uTime * 0.35, uTime * 0.2));
  vN = n;
  vec3 p = position + normal * n * uAmp * (0.6 + uMorph * 0.9);
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vNormal = normalize(normalMatrix * normal); vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const CORE_F = `
uniform vec3 uC1; uniform vec3 uC2; uniform float uGlow;
varying vec3 vNormal; varying vec3 vView; varying float vN;
void main(){
  float f = pow(1. - abs(dot(normalize(vNormal), normalize(vView))), 2.2);
  vec3 tint = mix(uC1, uC2, smoothstep(-.6, .6, vN));
  vec3 col = tint * (.35 + f * 1.15) * uGlow;
  gl_FragColor = vec4(col, clamp(f * .85 + .22, 0., .95));
}`;
const KNOT_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
const KNOT_F = `
uniform float uTime; uniform vec3 uC1; uniform vec3 uC2; uniform float uGlow;
varying vec2 vUv;
void main(){
  float run = pow(.5 + .5 * sin(vUv.x * 62.8318 * 3. - uTime * 2.4), 5.);
  vec3 col = mix(uC1, uC2, .5 + .5 * sin(vUv.x * 6.2831 * 2. + uTime * .6)) * (.3 + run * 1.5) * uGlow;
  gl_FragColor = vec4(col, .45 + run * .4);
}`;
const PART_V = `
uniform float uTime; uniform float uSize; attribute float aSeed; varying float vA;
void main(){
  float r = length(position.xz);
  float ang = uTime * (.18 + .5 / (r + .6)) + aSeed * 6.2831;
  float c = cos(ang), s = sin(ang);
  vec3 p = vec3(position.x * c - position.z * s, position.y + sin(uTime * .6 + aSeed * 20.) * .12, position.x * s + position.z * c);
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = uSize * (1. + aSeed * 1.4) * (9. / -mv.z);
  vA = .35 + .65 * fract(aSeed * 13.7);
  gl_Position = projectionMatrix * mv;
}`;
const PART_F = `
uniform vec3 uC1; uniform vec3 uC2; varying float vA;
void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d); gl_FragColor = vec4(mix(uC1, uC2, vA) * 1.6, a * vA); }`;

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 11);
const KNOTS: [number, number][] = [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [3, 7], [5, 6], [2, 7]];
const TIER_HUE: Record<string, string> = { legend: '#fff0a8', elite: '#ff4d6d', pro: '#ffb703', rising: '#2fd8ff' };

function useProgress() {
  const p = useRef(0);
  useEffect(() => {
    const on = () => { const h = document.documentElement.scrollHeight - window.innerHeight; p.current = h > 0 ? window.scrollY / h : 0; };
    on(); window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); };
  }, []);
  return p;
}

function Aura({ seed, mobile }: { seed: AuraSeed; mobile: boolean }) {
  const group = useRef<THREE.Group>(null);
  const knot = useRef<THREE.Mesh>(null);
  const prog = useProgress();
  const smooth = useRef(0);
  const h = hash(seed.slug);

  const cfg = useMemo(() => {
    const base = new THREE.Color(TIER_HUE[seed.tier] ?? '#ffb703');
    const alt = base.clone(); const hsl = { h: 0, s: 0, l: 0 }; alt.getHSL(hsl); alt.setHSL((hsl.h + 0.45 + (h % 100) / 1000) % 1, 0.9, 0.58);
    const [p, q] = KNOTS[h % KNOTS.length];
    const calm = Math.min(1, Math.max(0, (seed.winRate - 25) / 50)); // 0 turbulent .. 1 calm
    const power = Math.min(1, seed.matches / 450);
    return { c1: base, c2: alt, p, q, amp: 0.46 - calm * 0.28, glow: 0.8 + power * 0.7, count: Math.round((260 + power * 640) * (mobile ? 0.22 : 1)), speed: 0.7 + (1 - calm) * 0.8 };
  }, [seed, h, mobile]);

  const uni = useMemo(() => ({
    core: { uTime: { value: 0 }, uAmp: { value: cfg.amp }, uMorph: { value: 0 }, uC1: { value: cfg.c1 }, uC2: { value: cfg.c2 }, uGlow: { value: cfg.glow } },
    knot: { uTime: { value: 0 }, uC1: { value: cfg.c1 }, uC2: { value: cfg.c2 }, uGlow: { value: cfg.glow } },
    part: { uTime: { value: 0 }, uSize: { value: mobile ? 2.6 : 3.2 }, uC1: { value: cfg.c1 }, uC2: { value: cfg.c2 } },
  }), [cfg, mobile]);

  const geo = useMemo(() => {
    const pos = new Float32Array(cfg.count * 3), seedA = new Float32Array(cfg.count);
    const rnd = (() => { let s = h || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
    for (let i = 0; i < cfg.count; i++) {
      const r = 2.2 + rnd() * 2.2, th = rnd() * Math.PI * 2, y = (rnd() - 0.5) * 2.6 * (0.4 + rnd());
      pos[i * 3] = Math.cos(th) * r; pos[i * 3 + 1] = y; pos[i * 3 + 2] = Math.sin(th) * r; seedA[i] = rnd();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seedA, 1));
    return g;
  }, [cfg.count, h]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime * cfg.speed;
    smooth.current += (prog.current - smooth.current) * Math.min(1, dt * 3.2); // critically-damped-ish follow
    const s = smooth.current;
    uni.core.uTime.value = t; uni.knot.uTime.value = t; uni.part.uTime.value = t;
    uni.core.uMorph.value = 0.5 + 0.5 * Math.sin(s * Math.PI * 4);
    const g = group.current!;
    const drift = mobile ? 0.5 : 2.6;
    g.position.x = Math.sin(s * Math.PI * 2 + 0.6) * drift;           // glides right <-> left while you read
    g.position.y = Math.cos(s * Math.PI * 3) * 0.35;
    g.rotation.y = s * Math.PI * 3 + t * 0.12;                         // camera-orbit feel
    g.rotation.x = Math.sin(s * Math.PI * 2) * 0.35;
    g.scale.setScalar(0.92 + 0.28 * Math.sin(s * Math.PI * 2 + 1));
    if (knot.current) { knot.current.rotation.z = t * 0.25 + s * Math.PI * 5; knot.current.rotation.x = s * 2.2; }
  });

  return (
    <group ref={group}>
      <mesh>
        <icosahedronGeometry args={[1.3, mobile ? 12 : 48]} />
        <shaderMaterial vertexShader={CORE_V} fragmentShader={CORE_F} uniforms={uni.core} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={knot}>
        <torusKnotGeometry args={[2.15, 0.04, mobile ? 140 : 420, mobile ? 4 : 6, cfg.p, cfg.q]} />
        <shaderMaterial vertexShader={KNOT_V} fragmentShader={KNOT_F} uniforms={uni.knot} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <points geometry={geo}>
        <shaderMaterial vertexShader={PART_V} fragmentShader={PART_F} uniforms={uni.part} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
    </group>
  );
}

export function PlayerAuraScene({ seed }: { seed: AuraSeed }) {
  const reduced = useReducedMotion();
  const mobile = typeof window !== 'undefined' && (window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches);
  const fallback = <div aria-hidden className="fixed inset-0 -z-10" style={{ background: 'radial-gradient(60% 50% at 70% 40%, color-mix(in srgb, var(--c) 28%, transparent), transparent 70%)' }} />;
  if (reduced || !webglAvailable()) return fallback;
  return (
    <SceneBoundary fallback={fallback}>
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10" style={{ background: 'radial-gradient(90% 70% at 50% 100%, color-mix(in srgb, var(--c) 16%, #04060d), #04060d 70%)' }}>
        <Canvas dpr={mobile ? 0.9 : [1, 1.6]} camera={{ position: [0, 0, 7.5], fov: 45 }} gl={{ alpha: true, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }} style={{ opacity: mobile ? 0.7 : 1 }}>
          <Aura seed={seed} mobile={mobile} />
        </Canvas>
        {/* readability scrim: keeps body copy clear while the aura glides behind it */}
        <div className="absolute inset-0" style={{ background: mobile ? 'rgba(4,6,13,.45)' : 'linear-gradient(90deg, rgba(4,6,13,.82) 0%, rgba(4,6,13,.5) 50%, rgba(4,6,13,.3) 100%)' }} />
      </div>
    </SceneBoundary>
  );
}

export default PlayerAuraScene;
