// Faux volumetric god ray: soft across, fading along; slow independent flicker per shaft.
uniform float uAlpha;
varying vec2 vUv;
varying float vSeed;
void main() {
  float across = pow(1.0 - abs(vUv.x - 0.5) * 2.0, 2.2);
  float along = (1.0 - vUv.y) * smoothstep(0.0, 0.08, vUv.y);
  float flick = 0.7 + 0.3 * sin(uTime * (0.35 + vSeed * 0.5) + vSeed * 40.0);
  vec3 col = mix(uAccent, mix(uAuraA, uAuraB, vSeed), 0.35);
  float a = across * along * flick * uAlpha * uIntensity * (1.0 + 0.8 * uCharge);
  gl_FragColor = vec4(col * 1.3, a);
}
