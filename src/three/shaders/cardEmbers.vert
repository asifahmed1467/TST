// Embers rising from the base of the active card. Positions are procedural from aSeed; no CPU updates.
attribute vec4 aSeed; // x speed, y phase, z lane, w mix
uniform float uPixelRatio;
uniform float uSize;
varying float vAlpha;
varying float vMix;

void main() {
  float spd = (0.1 + aSeed.x * 0.16) * (1.0 + 1.5 * uCharge);
  float t = fract(uTime * spd + aSeed.y);
  vec3 p;
  p.x = (aSeed.z - 0.5) * 1.5 + sin(uTime * 0.9 + aSeed.y * 6.2831) * 0.07 * t;
  p.y = -1.08 + t * 2.3;
  p.z = 0.06 + (aSeed.w - 0.5) * 0.35;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vAlpha = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.55, 1.0, t)) * (0.4 + 0.6 * aSeed.w) * uIntensity;
  vMix = aSeed.w;
  float tw = 0.7 + 0.3 * sin(uTime * 3.0 + aSeed.y * 30.0);
  gl_PointSize = uSize * uPixelRatio * (0.5 + aSeed.x) * tw * (10.0 / -mv.z);
}
