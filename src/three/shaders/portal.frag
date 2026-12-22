// Portal: concentric segmented rings rotating in alternating directions + a swirling void core.
// uSpin is integrated on the CPU (speed multiplier changes never cause jumps). RINGS is a compile-time define.
#include ./noise.glsl

uniform float uSpin;
uniform float uSurge;   // 0..1 shockwave ring expanding outward
uniform vec3  uVoid;
varying vec2 vUv;
const float TAU = 6.2831853;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float ang = atan(p.y, p.x);
  vec3 col = vec3(0.0);
  float a = 0.0;

  // swirling void core
  float swirl = ang + uSpin * 0.35 - r * (3.0 + 2.0 * uCharge);
  float n = snoise(vec3(cos(swirl) * r * 1.6, sin(swirl) * r * 1.6, uTime * 0.25)) * 0.5 + 0.5;
  float coreMask = 1.0 - smoothstep(0.1, 0.42, r);
  vec3 core = mix(uVoid, mix(uAuraA, uAuraB, n), 0.55 * n * (0.4 + 0.6 * uCharge) * (r * 2.4));
  col = core;
  a = coreMask * 0.96;
  // inner rim glow
  float rim = smoothstep(0.05, 0.0, abs(r - 0.4)) ;
  col += mix(uAuraB, uAuraA, 0.3) * rim * (1.2 + 1.4 * uCharge) * uIntensity;
  a = max(a, rim);

  // rings
  for (int i = 0; i < RINGS; i++) {
    float fi = float(i);
    float t = fi / float(RINGS - 1);
    float rr = mix(0.5, 0.94, t);
    float dir = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    float rot = uSpin * dir * (0.35 + 0.12 * fi) + fi * 1.3;
    float segs = 3.0 + fi * 2.0;
    float w = mix(0.012, 0.006, t) * (1.0 + 0.5 * uCharge);
    float ring = smoothstep(w * 2.0, w * 0.2, abs(r - rr));
    float arcs = smoothstep(-0.2, 0.35, sin((ang + rot) * segs)) ;
    float full = mod(fi, 3.0) < 1.0 ? 1.0 : 0.0;     // every third ring is continuous
    float m = ring * mix(arcs, 1.0, full);
    float halo = exp(-abs(r - rr) * 45.0) * 0.22;
    vec3 rc = mix(uAuraA, uAuraB, t);
    rc = mix(rc, uAccent, 0.25 * uCharge);
    col += rc * (m * (1.5 + 1.2 * uCharge) + halo * mix(arcs, 1.0, full)) * uIntensity;
    a = max(a, clamp(m + halo, 0.0, 1.0));
  }

  // surge shockwave
  float sw = smoothstep(0.05, 0.0, abs(r - mix(0.3, 1.05, uSurge))) * (1.0 - uSurge);
  col += mix(uAuraB, vec3(1.0), 0.5) * sw * 2.0;
  a = max(a, sw);

  a *= 1.0 - smoothstep(0.92, 1.0, r);
  gl_FragColor = vec4(col * a, a); // premultiplied (material.premultipliedAlpha)
}
