// Ray shaft: instanced plane anchored at its base (y = 0 .. 1), widening toward the tip.
attribute float aSeed;
varying vec2 vUv;
varying float vSeed;
void main() {
  vUv = uv;
  vSeed = aSeed;
  vec3 p = position;
  p.x *= mix(0.25, 1.0, uv.y);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
}
