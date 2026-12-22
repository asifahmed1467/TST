// Aura sphere fragment: fresnel rim + plasma gradient. Colors only from uniforms (§17.7).
varying vec3 vNormalW;
varying vec3 vViewDir;
varying float vNoise;

void main() {
  vec3 n = normalize(vNormalW);
  float ndv = clamp(dot(n, normalize(vViewDir)), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.4);

  // slow A <-> B cycle, perturbed by the noise field so it reads as plasma
  float cycle = 0.5 + 0.5 * sin(uTime * 0.25 + vNoise * 2.5);
  vec3 plasma = mix(uAuraA, uAuraB, cycle);
  vec3 hot = mix(plasma, uAccent, 0.35 * uCharge + 0.15 * smoothstep(0.2, 0.9, vNoise * 0.5 + 0.5));

  float glow = (0.18 + fres * 1.6) * (0.7 + 0.8 * uCharge);
  vec3 col = hot * glow * uIntensity;
  // tint, never flat white: core highlight carries aura color
  col += mix(uAuraB, uAuraA, cycle) * pow(fres, 4.0) * (0.8 + uCharge) * uIntensity;

  float alpha = clamp((0.10 + fres * 0.9) * uIntensity, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}
