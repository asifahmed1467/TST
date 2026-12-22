// Base aura nebula: never black. Radial glow + slow noise clouds + converging light rays, tinted by progress.
#include ./noise.glsl
uniform float uAspect;
uniform float uRoll;
uniform float uDetail; // 0 = no noise (low tier)
varying vec2 vUv;
void main() {
  vec2 uv = (vUv - 0.5) * 2.0;
  uv.x *= uAspect;
  float cr = cos(uRoll), sr = sin(uRoll);
  uv = mat2(cr, -sr, sr, cr) * uv;
  vec2 c = uv - vec2(sin(uTime * 0.11 + uProgress * 5.0) * 0.18, cos(uTime * 0.09) * 0.12 + uVel * 0.12);
  float r = length(c);

  vec3 cMain = worldPal(uProgress);
  vec3 cSide = worldPal(clamp(uProgress + 0.28, 0.0, 1.0));
  vec3 cLow  = worldPal(clamp(uProgress - 0.22, 0.0, 1.0));

  vec3 col = uVoid * 1.6 + cMain * 0.07 + cLow * 0.035 * (0.5 + 0.5 * uv.y);
  float core = exp(-r * r * 1.35);
  col += cMain * core * 0.32 * (1.0 + abs(uVel) * 0.5);
  col += cSide * exp(-length(uv - vec2(0.9 * uAspect, -0.85)) * 1.3) * 0.2;
  col += cLow  * exp(-length(uv - vec2(-0.9 * uAspect, 0.95)) * 1.5) * 0.16;

  if (uDetail > 0.5) {
    float n = snoise(vec3(uv * 0.95, uTime * 0.045 + uProgress * 2.2)) * 0.5 + 0.5;
    float n2 = snoise(vec3(uv * 2.1 + 7.0, uTime * 0.07 - uProgress * 3.0)) * 0.5 + 0.5;
    col += mix(cMain, cSide, n2) * pow(n, 2.2) * 0.2 * (0.35 + core);
  }

  // rays converging on the vanishing point, speed-up with scroll
  float a = atan(c.y, c.x);
  float rays = pow(abs(sin(a * 6.0 + uTravel * 0.02 + uTime * 0.05)), 18.0) * smoothstep(2.2, 0.15, r);
  col += cSide * rays * (0.06 + abs(uVel) * 0.14);

  // soft edge falloff but keeps a floor so the screen is never pure black
  col *= 0.78 + 0.22 * smoothstep(2.4, 0.2, r);
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012; // anti-banding
  col *= 0.8; // keep body copy legible on top
  gl_FragColor = vec4(col, 1.0);
}
