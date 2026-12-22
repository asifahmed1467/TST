varying vec3 vColor;
varying float vA;
varying float vEdge;
varying float vAng;
varying float vSeed;
void main() {
  float e = clamp(vEdge, 0.0, 1.0);
  float band = pow(1.0 - abs(e * 2.0 - 1.0), 2.0); // soft glow band across the ring width
  float core = pow(band, 6.0);
  // broken energy arcs that rotate
  float arc = 0.55 + 0.45 * sin(vAng * (2.0 + floor(vSeed * 3.0)) + vSeed * 20.0 + uTime * 0.7);
  arc = smoothstep(0.1, 0.9, arc);
  vec3 col = vColor * (band * 0.9 + core * 1.4) + vec3(core * 0.35);
  gl_FragColor = vec4(col * arc, (band * 0.7 + core) * arc * vA * uIntensity);
}
