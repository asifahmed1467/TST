// Ember particles: drift upward with sine sway; uFlow is integrated on the CPU so speed
// can scale with charge without jumps. uBurst pushes particles radially (Surge).
attribute vec4 aSeed;   // x speed, y phase, z size, w mix
uniform float uFlow;
uniform float uBurst;
uniform float uPixelRatio;
uniform float uHeight;
uniform float uSize;

varying float vMix;
varying float vAlpha;

void main() {
  vec3 p = position;
  float h = uHeight;
  float rise = p.y + uFlow * (0.18 + aSeed.x * 0.35);
  p.y = mod(rise + h * 0.5, h) - h * 0.5;
  p.x += sin(uFlow * 0.35 + aSeed.y * 6.2831) * 0.35;
  p.z += cos(uFlow * 0.27 + aSeed.y * 6.2831) * 0.25;
  p += uPointer.xyy * vec3(0.15, 0.1, 0.0) * (0.5 + aSeed.x);
  // burst outward from the core
  p += normalize(p + 1e-4) * uBurst * (1.5 + aSeed.x * 3.5);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  float life = smoothstep(0.0, 0.18, (p.y / h) + 0.5) * (1.0 - smoothstep(0.82, 1.0, (p.y / h) + 0.5));
  vAlpha = life * (0.35 + 0.65 * aSeed.w) * uIntensity * (1.0 + 0.5 * uCharge);
  vMix = aSeed.w;
  float tw = 0.75 + 0.25 * sin(uTime * 2.0 + aSeed.y * 20.0);
  gl_PointSize = uSize * uPixelRatio * (0.4 + aSeed.z) * tw * (1.0 + 0.4 * uCharge) * (12.0 / -mv.z);
}
