// Ground marker: soft radial pool + crisp ring that pulses (3s sine, §17.6 Breathe), brighter when selected / hovered.
uniform float uPulse; // 0..1 pulse depth (teaser dots use more)
varying vec2 vUv;
varying vec3 vColor;
varying vec4 vData;
varying vec2 vFx;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;
  float sel = vData.w;
  float hov = vFx.x;
  float pulse = 0.5 + 0.5 * sin(uTime * 2.094 + vFx.y * 6.2831); // 3s period
  float amp = 1.0 - uPulse + uPulse * (0.55 + 0.45 * pulse);
  float pool = pow(1.0 - r, 2.2);
  float ringR = 0.72 + 0.04 * pulse * uPulse;
  float ring = smoothstep(0.1, 0.0, abs(r - ringR)) ;
  float strength = (0.55 + 0.6 * max(sel, hov)) * mix(0.7, 1.0, vData.z) * amp * uIntensity;
  vec3 col = mix(vColor, uAuraB, 0.15) * (pool * 1.1 + ring * 1.6) * strength;
  float core = smoothstep(0.22, 0.0, r) * uPulse;
  col += vColor * core * 1.8 * amp;
  gl_FragColor = vec4(col, clamp((pool * 0.8 + ring + core) * strength, 0.0, 1.0));
}
