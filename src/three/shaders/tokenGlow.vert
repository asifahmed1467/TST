// Instanced flat glow disc on the pitch under each token / slot. aFx: x hover, y phase.
attribute vec3 aColor;
attribute vec4 aData;   // z filled, w selected
attribute vec2 aFx;
varying vec2 vUv;
varying vec3 vColor;
varying vec4 vData;
varying vec2 vFx;
void main() {
  vUv = uv;
  vColor = aColor;
  vData = aData;
  vFx = aFx;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
