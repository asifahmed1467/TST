// Pitch floor: passes world-space XZ so the fragment stage can draw markings + tron grid procedurally.
varying vec2 vXZ;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vXZ = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
