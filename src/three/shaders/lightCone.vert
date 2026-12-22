// Open cone: view-space normal + position for a soft fresnel-faded volumetric look.
varying vec3 vN;
varying vec3 vV;
varying float vH;
void main() {
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  vV = normalize(-mv.xyz);
  vH = uv.y; // 1 at apex (top), 0 at base — set by geometry orientation
  gl_Position = projectionMatrix * mv;
}
