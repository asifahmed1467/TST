varying float vA;
varying float vT;
varying float vMix;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float soft = pow(1.0 - d * 2.0, 2.0);
  vec3 col = mix(uAuraA, uAuraB, vMix);
  col = mix(col, uAccent, 0.3 * uCharge);
  col *= 1.0 + 1.6 * vT;                         // brighter as it nears the core
  gl_FragColor = vec4(col * 1.4, soft * vA);
}
