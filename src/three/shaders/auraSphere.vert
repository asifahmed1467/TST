// Aura sphere vertex: simplex-noise displacement that breathes and grows with uCharge.
// AURA_UNIFORM_GLSL is prepended from JS.
#include ./noise.glsl

varying vec3 vNormalW;
varying vec3 vViewDir;
varying float vNoise;

void main() {
  float amp = 0.10 + 0.22 * uCharge;
  float speed = 0.35 + 0.9 * uCharge;
  float n = snoise(position * 1.4 + vec3(0.0, uTime * speed, uTime * 0.17));
  float n2 = snoise(position * 3.1 - vec3(uTime * 0.4 * speed, 0.0, 0.0)) * 0.35;
  float d = (n + n2) * amp;
  // pointer-driven bulge toward the cursor
  d += 0.05 * uCharge * dot(normalize(position), normalize(vec3(uPointer, 0.6)));
  vec3 displaced = position + normal * d;
  vNoise = n;
  vNormalW = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
  vViewDir = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
