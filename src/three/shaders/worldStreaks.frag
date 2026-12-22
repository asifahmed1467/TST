varying vec3 vColor;
varying float vA;
varying vec2 vUv;
varying float vShard;
void main() {
  float x = abs(vUv.x - 0.5) * 2.0;
  float across = pow(1.0 - x, 2.0);
  float along = mix(pow(vUv.y, 1.6), 1.0 - abs(vUv.y - 0.5) * 2.0, vShard); // streak: bright head toward camera
  float diamond = mix(1.0, smoothstep(1.0, 0.0, x + abs(vUv.y - 0.5) * 2.0), vShard);
  float a = across * along * diamond;
  vec3 col = mix(vColor, vec3(1.0), pow(a, 3.0) * 0.6);
  gl_FragColor = vec4(col * 1.4, a * vA * uIntensity);
}
