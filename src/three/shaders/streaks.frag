// Volumetric light streak: long thin plane, gradient alpha along both axes, slow sweep.
uniform float uSeed;
uniform float uMixAmt;
varying vec2 vUv;

void main() {
  float along = smoothstep(0.0, 0.35, vUv.x) * (1.0 - smoothstep(0.65, 1.0, vUv.x));
  float across = pow(1.0 - abs(vUv.y - 0.5) * 2.0, 3.0);
  float pulse = 0.65 + 0.35 * sin(uTime * 0.4 + uSeed * 6.2831);
  vec3 col = mix(uAuraA, uAuraB, uMixAmt);
  float a = along * across * pulse * 0.55 * uIntensity * (1.0 + 0.6 * uCharge);
  gl_FragColor = vec4(col * 1.4, a);
}
