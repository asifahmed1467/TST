// Mini player card: rounded rect, tier-coloured holographic border, number + role from a glyph atlas,
// Shimmer sweep, soft outer glow (emissive + bloom, §17.3). Empty slot = dashed hollow outline with role only.
uniform sampler2D uAtlas;
uniform vec2  uGrid;     // atlas cols, rows
uniform vec3  uVoid;
varying vec2 vUv;
varying vec3 vColor;
varying vec4 vData;
varying vec2 vFx;
varying float vDist;

const float AR = 0.78;   // card width / height
const float PAD = 1.6;   // quad is PAD x the card

float sdRound(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }

float glyph(float cell, vec2 lp, vec2 centre, float half_) {
  vec2 uv = (lp - centre) / (2.0 * half_) + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  float col = mod(cell, uGrid.x);
  float row = floor(cell / uGrid.x);
  vec2 a = (vec2(col, uGrid.y - 1.0 - row) + uv) / uGrid;
  return texture2D(uAtlas, a).a;
}

void main() {
  vec2 lp = (vUv - 0.5) * PAD;                       // card local units: card spans x in +-0.39, y in +-0.5
  float filled = vData.z;
  float sel = vData.w;
  float hov = vFx.x;
  vec2 hb = vec2(AR * 0.5, 0.5);
  float d = sdRound(lp, hb, 0.1);

  float body = 1.0 - smoothstep(-0.01, 0.01, d);
  float edge = 1.0 - smoothstep(0.0, 0.035 + 0.02 * sel, abs(d + 0.02));
  float glow = exp(-max(d, 0.0) * mix(9.0, 5.0, max(hov, sel))) * mix(0.22, 0.6, filled) * (0.5 + 0.5 * max(hov, sel)) * (1.0 - body);

  // dashed outline for empty slots
  float ang = atan(lp.y, lp.x);
  float dash = mix(smoothstep(0.1, 0.4, sin(ang * 14.0 + uTime * 0.8)), 1.0, filled);

  vec3 base = mix(uVoid, vColor, 0.16 + 0.1 * (0.5 + 0.5 * lp.y));
  vec3 col = base * filled * body;

  // Shimmer sweep
  float sweep = fract(uTime * 0.2 + vFx.y);
  float band = smoothstep(0.1, 0.0, abs((lp.x + lp.y * 0.6) * 1.2 - (sweep * 3.0 - 1.5)));
  col += vColor * band * 0.35 * filled * body;

  // glyphs
  float num = glyph(vData.x, lp, vec2(0.0, 0.12), 0.31) * filled;
  float role = glyph(vData.y, lp, vec2(0.0, -0.345), 0.13);
  vec3 hi = mix(vec3(1.0), vColor, 0.25);
  col += hi * num * 1.15;
  col += mix(vColor, hi, filled) * role * mix(0.9, 0.75, filled);

  vec3 borderCol = vColor * (1.6 + 1.2 * sel + 0.6 * hov) * uIntensity;
  col += borderCol * edge * dash * mix(0.55, 1.0, filled);

  float a = clamp(body * mix(0.1, 0.92, filled) + edge * dash + glow + (num + role) * body, 0.0, 1.0);
  col += vColor * glow * 1.4;
  // atmospheric fade with distance
  float fog = clamp(1.0 - (vDist - 14.0) / 22.0, 0.35, 1.0);
  gl_FragColor = vec4(col, a * fog);
}
