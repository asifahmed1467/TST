// Energy streaks (long) and shards (short, wide, diamond) racing past the camera.
attribute vec4 aSeed; // x depth phase, y angle, z radius, w kind/length
uniform float uRadius;
varying vec3 vColor;
varying float vA;
varying vec2 vUv;
varying float vShard;
void main() {
  float z0 = -(uDepth - mod(aSeed.x * uDepth + uTravel * (1.0 + aSeed.w * 0.6), uDepth));
  float t = -z0 / uDepth;
  float shard = step(0.82, aSeed.w);
  float ang = aSeed.y * 6.2831 + uTime * 0.03 * (aSeed.w - 0.5);
  float r = uRadius * (0.35 + aSeed.z * 1.25);
  vec3 radial = vec3(cos(ang), sin(ang), 0.0);
  vec3 tang = vec3(-radial.y, radial.x, 0.0);
  float len = mix(2.2 + aSeed.w * 5.0, 1.1 + aSeed.w, shard) * (1.0 + abs(uVel) * 5.5);
  float wid = mix(0.018, 0.09, shard) * uRadius;
  vec3 p = radial * r + tang * position.x * wid + vec3(0.0, 0.0, z0 + position.y * len);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  vUv = vec2(position.x + 0.5, position.y + 0.5);
  vShard = shard;
  vColor = worldPal(clamp(uProgress + (aSeed.z - 0.5) * 0.5 + shard * 0.2, 0.0, 1.0));
  vA = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.7, 1.0, t)) * (0.5 + 0.5 * aSeed.z) * (0.45 + abs(uVel) * 1.0);
}
