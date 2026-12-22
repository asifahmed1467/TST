varying float vA;
varying float vMix;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float soft = pow(1.0 - d * 2.0, 2.0);
  vec3 col = mix(uAuraB, uAccent, vMix * 0.6);
  gl_FragColor = vec4(col * 1.5, soft * vA * 0.55);
}
