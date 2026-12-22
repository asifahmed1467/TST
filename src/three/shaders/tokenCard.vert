// Instanced billboard mini-card. instanceMatrix = translation + uniform scale (CPU writes it every frame).
attribute vec3 aColor;  // tier colour (or aura-2 for empty slots)
attribute vec4 aData;   // x number cell, y role cell, z filled (0/1), w selected (0..1)
attribute vec2 aFx;     // x hover 0..1, y phase
uniform float uSize;
varying vec2 vUv;
varying vec3 vColor;
varying vec4 vData;
varying vec2 vFx;
varying float vDist;
void main() {
  vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float s = length(instanceMatrix[0].xyz);
  vec2 q = position.xy * uSize * s * 1.6; // quad = 1.6 x card height (room for the glow)
  vec4 mv = c + vec4(q, 0.0, 0.0);
  gl_Position = projectionMatrix * mv;
  vUv = uv;
  vColor = aColor;
  vData = aData;
  vFx = aFx;
  vDist = -mv.z;
}
