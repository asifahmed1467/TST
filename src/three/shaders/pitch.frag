// Dark turf + glowing FIFA-proportion line markings + tron perspective grid that fades to black.
// Colours: uAuraA (grid / turf tint), uAuraB (lines), uVoid (background). No literals.
uniform vec2  uPitch;   // width (x), length (z) in world units
uniform float uDetail;  // 0..1 (LOW = 0: no mow stripes / fine grid)
uniform float uFade;    // radius at which everything has faded to void
uniform vec3  uVoid;
uniform float uSelect;  // 0..1 extra line glow (e.g. when a token is picked up)
varying vec2 vXZ;

float sdBox(vec2 p, vec2 h) { vec2 q = abs(p) - h; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }

void main() {
  vec2 p = vXZ;
  vec2 h = uPitch * 0.5;
  float s = uPitch.y / 105.0; // metres -> world

  // ---- line distances (min over all markings)
  float d = abs(sdBox(p, h));                                     // touchlines + goal lines
  d = min(d, mix(1e3, abs(p.y), step(abs(p.x), h.x)));            // halfway line
  d = min(d, abs(length(p) - 9.15 * s));                           // centre circle
  float spot = 0.0;
  vec2 pa = vec2(p.x, abs(p.y));                                   // mirror both halves
  float boxEdge = h.y - 16.5 * s;
  d = min(d, abs(sdBox(pa - vec2(0.0, h.y - 8.25 * s), vec2(20.16 * s, 8.25 * s))));   // penalty area
  d = min(d, abs(sdBox(pa - vec2(0.0, h.y - 2.75 * s), vec2(9.16 * s, 2.75 * s))));    // goal area
  vec2 ps = vec2(0.0, h.y - 11.0 * s);
  float arc = abs(length(pa - ps) - 9.15 * s);
  arc = mix(1e3, arc, step(pa.y, boxEdge));                        // only outside the box
  d = min(d, arc);
  spot = length(pa - ps) - 0.045; spot = min(spot, length(p) - 0.045);
  vec2 cc = abs(pa) - h;                                           // corner arcs
  d = min(d, mix(1e3, abs(length(cc) - 1.0 * s), step(cc.x, 0.0) * step(cc.y, 0.0)));

  float fw = fwidth(d) + 1e-4;
  float w = 0.016;
  float line = 1.0 - smoothstep(w - fw, w + fw, d);
  line = max(line, 1.0 - smoothstep(-fw, fw, spot));
  float glow = (1.0 / (1.0 + pow(d / 0.07, 2.0))) * 0.35;

  // ---- turf
  float inside = 1.0 - smoothstep(-0.02, 0.02, sdBox(p, h));
  float stripe = step(0.5, fract(p.y / (uPitch.y / 10.0))) * uDetail;
  vec3 turf = mix(uVoid, uAuraA, 0.05 + 0.025 * stripe);
  turf = mix(uVoid, turf, 0.55 + 0.45 * inside);

  // ---- tron grid (world-aligned, fades with distance and toward the pitch)
  float cell = 0.5;
  vec2 g = abs(fract(p / cell - 0.5) - 0.5) / (fwidth(p / cell) + 1e-4);
  float grid = 1.0 - min(min(g.x, g.y), 1.0);
  float outside = smoothstep(0.0, 1.2, sdBox(p, h));
  float gridAmt = grid * mix(0.10, 0.55, outside);
  float cell2 = cell * 4.0;
  vec2 g2 = abs(fract(p / cell2 - 0.5) - 0.5) / (fwidth(p / cell2) + 1e-4);
  gridAmt += (1.0 - min(min(g2.x, g2.y), 1.0)) * 0.35 * outside * uDetail;

  float r = length(p);
  float fade = 1.0 - smoothstep(uFade * 0.25, uFade, r);
  fade *= fade;

  vec3 col = turf;
  col += uAuraA * gridAmt * fade * 1.4 * (0.7 + 0.3 * sin(uTime * 0.6 - r * 0.5));
  col += uAuraB * (line * 1.7 + glow) * (0.8 + 0.5 * uSelect) * uIntensity * mix(1.0, fade, 0.5);
  // central spill so the pitch reads as lit
  col += uAuraA * 0.05 * (1.0 - smoothstep(0.0, uPitch.y * 0.6, r)) * inside;
  col = mix(uVoid, col, 0.35 + 0.65 * fade);
  gl_FragColor = vec4(col, 1.0);
}
