// Ember particles fragment: soft additive disc tinted by the aura gradient (no hard edges).
varying float vMix;
varying float vAlpha;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float soft = pow(1.0 - d * 2.0, 2.0);
  vec3 col = mix(uAuraA, uAuraB, vMix);
  col = mix(col, uAccent, 0.2 * uCharge);
  gl_FragColor = vec4(col * 1.6, soft * vAlpha);
}
