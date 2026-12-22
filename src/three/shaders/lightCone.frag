// Stadium light cone: bright near the apex, fading toward the ground; edges feathered by fresnel.
varying vec3 vN;
varying vec3 vV;
varying float vH;
void main() {
  float f = abs(dot(normalize(vN), normalize(vV)));
  float body = pow(f, 1.6);
  float along = pow(vH, 1.3);
  vec3 col = mix(uAuraB, uAuraA, 0.35) + vec3(0.1);
  float a = body * along * 0.17 * uIntensity * (0.85 + 0.15 * sin(uTime * 1.3 + vH * 6.0));
  gl_FragColor = vec4(col * 1.2, a);
}
