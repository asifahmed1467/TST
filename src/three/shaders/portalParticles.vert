// Particles spiral inward and are sucked into the portal core. uFlow is CPU-integrated.
attribute vec4 aSeed; // x phase, y angle, z size, w speed
uniform float uFlow;
uniform float uPixelRatio;
uniform float uSize;
uniform float uSurge;
varying float vA;
varying float vT;
varying float vMix;
void main() {
  float t = fract(uFlow * (0.07 + aSeed.w * 0.06) + aSeed.x);
  float r = mix(1.12, 0.03, pow(t, 1.35));
  float ang = aSeed.y * 6.2831853 + t * (2.2 + aSeed.w * 2.0) + uTime * 0.05;
  vec3 p = vec3(cos(ang) * r, sin(ang) * r, (aSeed.z - 0.5) * 0.3);
  p.xy += p.xy * uSurge * 0.35;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vT = t;
  vMix = aSeed.w;
  vA = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.88, 1.0, t)) * uIntensity * (1.0 + 0.5 * uCharge);
  gl_PointSize = uSize * uPixelRatio * (0.5 + aSeed.z) * (1.0 - 0.6 * t) * (1.0 + 0.5 * uCharge) * (6.0 / -mv.z);
}
