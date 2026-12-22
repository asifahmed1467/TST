// Floating dust motes: slow upward drift + sway in a box; additive soft discs.
attribute vec4 aSeed; // x speed, y phase, z size, w tint mix
uniform vec3  uBox;
uniform float uPixelRatio;
uniform float uSize;
varying float vA;
varying float vMix;
void main() {
  vec3 p = position;
  p.y = mod(p.y + uTime * (0.04 + aSeed.x * 0.08) * uBox.y * 0.15, uBox.y) ;
  p.x += sin(uTime * 0.2 + aSeed.y * 6.2831) * 0.25;
  p.z += cos(uTime * 0.17 + aSeed.y * 6.2831) * 0.25;
  p -= vec3(0.0, 0.0, 0.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float life = smoothstep(0.0, 0.15, p.y / uBox.y) * (1.0 - smoothstep(0.8, 1.0, p.y / uBox.y));
  float tw = 0.6 + 0.4 * sin(uTime * 1.5 + aSeed.y * 20.0);
  vA = life * tw * (0.3 + 0.7 * aSeed.w) * uIntensity;
  vMix = aSeed.w;
  gl_PointSize = uSize * uPixelRatio * (0.5 + aSeed.z) * (8.0 / -mv.z);
}
