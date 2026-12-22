// Flat glow: radial pool + optional bright ring at uRing (0 = no ring). Used under pedestals / plinths.
uniform float uRing;
uniform float uStrength;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;
  float pool = pow(1.0 - r, 2.0);
  float pulse = 0.85 + 0.15 * sin(uTime * 2.094);
  float ring = uRing > 0.0 ? smoothstep(0.045, 0.0, abs(r - uRing)) : 0.0;
  vec3 col = mix(uAuraA, uAuraB, smoothstep(0.2, 0.9, r));
  col = mix(col, uAccent, 0.35 * uCharge);
  float a = (pool * 0.55 + ring) * uStrength * pulse * uIntensity * (1.0 + 0.6 * uCharge);
  gl_FragColor = vec4(col * 1.5, clamp(a, 0.0, 1.0));
}
