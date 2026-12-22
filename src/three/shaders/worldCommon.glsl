// ScrollWorld shared uniforms + palette. Colours arrive as uniforms (club.config via palette.ts), never hex.
uniform vec3  uGold;      // legend colour
uniform vec3  uVoid;      // base void colour
uniform float uProgress;  // damped whole-page scroll 0..1
uniform float uTravel;    // accumulated flight distance
uniform float uVel;       // signed normalised scroll velocity -1..1
uniform float uDepth;     // tunnel length

// violet (A) -> cyan (B) -> magenta (accent) -> gold
vec3 worldPal(float p) {
  float x = clamp(p, 0.0, 1.0) * 3.0;
  vec3 c = mix(uAuraA, uAuraB, smoothstep(0.0, 1.0, x));
  c = mix(c, uAccent, smoothstep(1.0, 2.0, x));
  c = mix(c, uGold, smoothstep(2.0, 3.0, x));
  return c;
}
