// Depth-layered dust: violet / cyan / magenta / gold sprites, parallax by per-point speed.
attribute vec4 aSeed; // x size, y phase, z hue, w speed
uniform float uRadius;
uniform float uPixelRatio;
uniform float uSize;
varying vec3 vColor;
varying float vA;
void main() {
  float z = -(uDepth - mod(position.z * uDepth + uTravel * (0.55 + aSeed.w * 0.9), uDepth));
  float t = -z / uDepth;
  vec2 xy = position.xy * uRadius * 1.9;
  xy += vec2(sin(uTime * 0.3 + aSeed.y * 6.28), cos(uTime * 0.27 + aSeed.y * 6.28)) * 0.18;
  vec4 mv = modelViewMatrix * vec4(xy, z, 1.0);
  gl_Position = projectionMatrix * mv;
  float tw = 0.65 + 0.35 * sin(uTime * 2.0 + aSeed.y * 40.0);
  vA = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.75, 1.0, t)) * tw * (0.5 + 0.5 * aSeed.x);
  vColor = worldPal(clamp(uProgress + (aSeed.z - 0.5) * 0.9, 0.0, 1.0));
  gl_PointSize = clamp(uSize * uPixelRatio * (0.5 + aSeed.x) * (7.0 / max(-mv.z, 0.5)), 1.0, 26.0 * uPixelRatio);
}
