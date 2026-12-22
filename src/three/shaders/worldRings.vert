// Instanced flat annuli flying toward the camera; position along z wraps with uTravel.
attribute vec4 aSeed; // x depth phase, y radius, z hue offset, w rotation / gap seed
uniform float uRadius;
varying vec3 vColor;
varying float vA;
varying float vEdge;
varying float vAng;
varying float vSeed;
void main() {
  float z = -(uDepth - mod(aSeed.x * uDepth + uTravel, uDepth)); // -depth .. 0
  float t = -z / uDepth;                                          // 0 near .. 1 far
  float R = uRadius * (0.75 + aSeed.y * 1.1);
  vec2 sway = vec2(sin(z * 0.075 + uTime * 0.17 + aSeed.w * 6.0), cos(z * 0.06 + uTime * 0.13 + aSeed.w * 4.0)) * uRadius * 0.28;
  float rot = aSeed.w * 6.2831 + uTime * (0.08 + aSeed.y * 0.12) * (aSeed.z > 0.5 ? 1.0 : -1.0) + uTravel * 0.01;
  float cr = cos(rot), sr = sin(rot);
  vec2 q = position.xy * R;
  q = mat2(cr, -sr, sr, cr) * q;
  vec4 mv = modelViewMatrix * vec4(q + sway, z, 1.0);
  gl_Position = projectionMatrix * mv;
  vEdge = (length(position.xy) - 0.9) / 0.1;
  vAng = atan(position.y, position.x);
  vSeed = aSeed.w;
  vColor = worldPal(clamp(uProgress + (aSeed.z - 0.5) * 0.35 - t * 0.12, 0.0, 1.0));
  float nearFade = smoothstep(0.0, 0.14, t);
  float farFade = 1.0 - smoothstep(0.62, 1.0, t);
  vA = nearFade * farFade * (0.5 + 0.4 * aSeed.y) * (0.85 + abs(uVel) * 0.6);
}
