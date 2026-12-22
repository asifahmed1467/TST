varying vec3 vColor;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float s = pow(1.0 - d * 2.0, 2.0);
  gl_FragColor = vec4(vColor * 1.5 + s * 0.3, s * vA * uIntensity);
}
