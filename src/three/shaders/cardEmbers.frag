// Soft additive ember disc in the tier colour; high-mix sparks lean toward the aura gradient (white-gold on legend).
varying float vAlpha;
varying float vMix;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float soft = pow(1.0 - d * 2.0, 2.0);
  vec3 spark = mix(uAccent, uAuraB, 0.4) + 0.35;
  vec3 col = mix(uAccent, spark, vMix * vMix) * 1.7;
  gl_FragColor = vec4(col, soft * vAlpha);
  gl_FragColor = linearToOutputTexel(gl_FragColor);
}
