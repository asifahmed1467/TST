// Aura flame (§4.6): noise-driven tongues of light licking up from a photo silhouette.
// Silhouette comes from the photo alpha (uHasMask = 1, cut-out PNG) or an elliptical mask (uHasMask = 0).
// The quad is larger than the photo; uPad = quad size / photo size so the mask maps back onto the photo.
// Colours ONLY from uniforms (Plasma ramp uAuraA -> uAuraB, hot core toward uAccent).
varying vec2 vUv;
uniform sampler2D uMask;
uniform float uHasMask;
uniform vec2  uPad;

#include ./noise.glsl

// Silhouette field in 0..1. Cut-out mode samples the photo alpha through its MIPMAPS (texture bias) so the
// blur is smooth and costs a handful of taps; ellipse mode is analytic.
float silhouette(vec2 uv, float bias) {
  vec2 q = (uv - 0.5) * uPad + 0.5;
  if (uHasMask > 0.5) return texture2D(uMask, q, bias).a;
  vec2 e = (uv - vec2(0.5, 0.46)) / vec2(0.3, 0.42);
  return 1.0 - smoothstep(0.45 + bias * 0.05, 1.0 + bias * 0.12, length(e));
}

float halo(vec2 uv) {
  float acc = silhouette(uv, 3.0) * 0.4;
  acc += silhouette(uv, 5.0) * 0.3;
  acc += silhouette(uv, 6.5) * 0.3;
  vec2 o = vec2(0.03, 0.045);
  acc += 0.35 * (silhouette(uv + o * vec2(1.0, 1.0), 4.0) + silhouette(uv + o * vec2(-1.0, 1.0), 4.0)
               + silhouette(uv + o * vec2(1.0, -1.0), 4.0) + silhouette(uv + o * vec2(-1.0, -1.0), 4.0)) * 0.25;
  return acc / 1.35;
}

void main() {
  vec2 uv = vUv;
  float t = uTime;
  float n1 = snoise(vec3(uv * vec2(3.0, 2.0) + vec2(0.0, -t * 0.7), t * 0.15));
  float n2 = snoise(vec3(uv * vec2(9.0, 5.5) + vec2(0.0, -t * 1.5), 3.7 + t * 0.25));
  float turb = n1 * 0.6 + n2 * 0.4;

  // sample the silhouette from below the pixel so flames reach upward; energy raises the reach
  float reach = 0.05 + (0.5 + 0.5 * turb) * 0.11 * (0.6 + 0.5 * uIntensity + 0.5 * uCharge);
  vec2 suv = uv + vec2(turb * 0.05, -reach);
  float h = halo(suv);

  // ragged tongues: noise pushes the field over/under the threshold near the silhouette edge
  float gate = smoothstep(0.03, 0.3, h); // no flame far from the body
  float v = h + turb * 0.6 * gate * (0.35 + 0.65 * (1.0 - h)) + 0.06 * uCharge * gate;
  float f = smoothstep(0.34, 0.7, v);
  
  // keep the quad edges dark so the glow never clips into a hard rectangle
  float edge = smoothstep(0.0, 0.14, uv.x) * smoothstep(1.0, 0.86, uv.x)
             * smoothstep(0.0, 0.3, uv.y) * smoothstep(1.0, 0.7, uv.y);

  // ramp: aura A at the outer licks -> tier accent mid -> accent warmed toward aura B at the hot core
  vec3 col = mix(uAuraA, uAccent, smoothstep(0.05, 0.65, f));
  col = mix(col, mix(uAccent, uAuraB, 0.2) + 0.1, smoothstep(0.7, 1.0, f) * (0.4 + 0.3 * uCharge));
  float energy = uIntensity * (1.0 + 0.6 * uCharge);
  col *= f * (0.28 + 0.4 * f) * energy;

  float alpha = clamp(f * edge * min(energy, 1.4), 0.0, 1.0);
  gl_FragColor = vec4(col * edge, alpha);
  gl_FragColor = linearToOutputTexel(gl_FragColor);
}
