// Holographic player card (§4.4). One quad slightly larger than the card: rounded-rect SDF, an inset PHOTO WINDOW
// and a FRAME band around it. The photo pixels are composited TRUE (no grading, no UV warp, no overlay) inside the
// window; every aura effect lives outside it: animated rim glow, energy edge, border Shimmer sweep, corner embers
// and the tier-coloured back-glow halo in the padding around the card.
// uMode 0 = front face, 1 = back face (stats canvas in uLabel). Colours ONLY from uniforms.
// Contract uniforms (uTime,uAuraA,uAuraB,uAccent,uIntensity,uCharge,uPointer) are prepended by withAura().
varying vec2 vUv;

uniform sampler2D uPhoto;   // photo (cut-out alpha or opaque)
uniform sampler2D uNumber;  // jersey number outline (alpha)
uniform sampler2D uLabel;   // badge/name (front) or stats (back), premultiplied-free RGBA
uniform vec4  uPhotoST;     // xy scale, zw offset (cover fit inside the photo window)
uniform vec2  uSize;        // quad size in world units (card + halo padding)
uniform vec2  uCard;        // card size in world units
uniform float uFrame;       // frame band width (world units): photo window = card inset by this
uniform vec3  uVoid;        // --void
uniform float uMode;
uniform float uHasPhoto;
uniform float uActive;      // 0..1 (continuous focus)
uniform float uHover;       // 0..1 pointer over active card
uniform float uSweep;       // 0..1 Shimmer progress, <0 = idle
uniform float uBright;      // inactive cards darker (frame / backdrop only, never the photo)
uniform float uOpacity;
uniform float uRim;         // rim-light multiplier (legend extra)
uniform float uPhase;       // per-card phase offset
uniform float uPop;         // 0..1 short glow pop when the card becomes active
uniform float uGlow;        // emissive gain of the border / energy edge (bloom threshold sits above photo luminance)

float sdRoundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 p = (vUv - 0.5) * uSize;
  vec2 hc = uCard * 0.5;
  float d = sdRoundRect(p, hc, 0.09);
  float aa = 0.006;
  float mask = 1.0 - smoothstep(-aa, aa, d);
  float act = uActive;
  float pulse = 0.5 + 0.5 * sin(uTime * 2.094 + uPhase);

  // ---------------------------------------------------------------- halo (outside the card)
  float halo = 0.0;
  vec3 haloCol = vec3(0.0);
  if (d > -aa) {
    float dist = max(d, 0.0);
    float theta = atan(p.y / hc.y, p.x / hc.x);
    float flow = 0.55 + 0.45 * sin(theta * 5.0 - uTime * 1.7 + uPhase) * sin(theta * 3.0 + uTime * 0.9);
    float strength = (0.22 + 0.55 * act + 0.5 * uCharge + 0.3 * uPop) * (0.75 + 0.25 * pulse) * uRim;
    halo = exp(-dist * 17.0) * strength * flow * (1.0 - mask);
    // outer energy tongues: streaks that fade out away from the edge
    float tongue = pow(max(0.0, sin(theta * 11.0 + uTime * 2.3 + uPhase * 2.0)), 6.0) * exp(-dist * 24.0) * (0.4 + 0.6 * act);
    halo += tongue * 0.55 * (1.0 - mask);
    haloCol = mix(uAccent, mix(uAuraA, uAuraB, 0.5 + 0.5 * sin(theta * 2.0 + uTime * 0.6)), 0.3) * 1.6;
  }
  if (mask < 0.003 && halo < 0.006) discard;
  float inside = -d;

  // diagonal coordinate for the holo foil / shimmer band
  vec2 cuv = p / uCard + 0.5;
  float s = (cuv.x + cuv.y) * 0.5;
  float band = 0.0;
  if (uSweep >= 0.0) {
    float pos = mix(-0.3, 1.3, uSweep);
    float x = (s - pos) / 0.075;
    band = exp(-x * x);
  }
  vec2 pp = 0.5 + 0.5 * uPointer;
  vec2 pd = (cuv - pp) * vec2(1.0, 1.5);
  float shine = exp(-dot(pd, pd) * 10.0) * uHover;
  float foil = 0.5 + 0.5 * sin(s * 7.0 + uTime * 0.6 + uPhase + (uPointer.x + uPointer.y) * 1.5);
  vec3 iri = mix(uAuraA, uAuraB, foil);

  // ---------------------------------------------------------------- regions
  float wd = sdRoundRect(p, hc - vec2(uFrame), 0.05);       // <0 inside the photo window
  float winMask = 1.0 - smoothstep(-aa, aa, wd);
  float frameMask = mask * (1.0 - winMask);

  // ---------------------------------------------------------------- backdrop (behind the photo only)
  vec2 lit = cuv - vec2(0.5, 0.64);
  vec3 col = uVoid + uAccent * 0.2 * (1.0 - clamp(length(lit * vec2(1.0, 0.8)) * 1.35, 0.0, 1.0));
  col += iri * 0.035;
  // frame band: slightly lifted void with a tier gradient so the aura reads around the photo
  col = mix(col, uVoid + mix(uAccent, iri, 0.35) * (0.10 + 0.08 * act), frameMask);

  float num = 0.0;
  if (uMode < 0.5) {
    num = texture2D(uNumber, cuv).a;
    col += uAccent * num * (0.45 + 0.35 * act + 0.3 * uCharge) * winMask; // behind the photo, shows through cut-outs
  } else {
    col = mix(col, uVoid, 0.35);
  }

  // ---------------------------------------------------------------- frame effects (never over the window)
  // animated rim glow hugging the outer edge
  float rim = exp(-inside * 22.0) * (0.3 + 0.9 * act + 0.5 * uCharge + 0.6 * uPop) * (0.8 + 0.4 * pulse) * uRim;
  // energy edge: bright flowing line along the photo window boundary (frame side only)
  float edgeD = max(wd, 0.0);
  float theta2 = atan(p.y / hc.y, p.x / hc.x);
  float energy = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(theta2 * 6.0 - uTime * 2.2 + uPhase), 2.0);
  float edge = (1.0 - smoothstep(0.0, 0.011, edgeD)) * step(0.0, wd + aa) * energy * (0.5 + 0.7 * act + 0.5 * uCharge);
  float inner = exp(-edgeD * 60.0) * 0.18 * (0.5 + act); // soft glow just outside the window edge

  // corner embers: rising sparks hugging the four corners of the frame
  float emb = 0.0;
  {
    vec2 q = abs(p) / hc;                         // 0..1 folded into one corner
    float dc = length((q - vec2(1.0)) * vec2(hc.x, hc.y) / hc.x);
    float zone = smoothstep(0.62, 0.05, dc);
    vec2 g = vec2(abs(p.x) * 34.0, abs(p.y) * 34.0 - uTime * 2.2);
    vec2 cell = floor(g);
    float h = hash21(cell + floor(sign(p) * 3.0 + 7.0));
    vec2 f = fract(g) - 0.5;
    float dotv = smoothstep(0.34, 0.0, length(f)) * step(0.82, h);
    float tw = 0.5 + 0.5 * sin(uTime * (2.0 + h * 5.0) + h * 40.0);
    emb = dotv * tw * zone * (0.5 + 0.8 * act + 0.5 * uCharge);
  }

  vec3 accentLit = mix(uAccent, iri, 0.3);
  vec3 fx = vec3(0.0);
  fx += accentLit * rim * 0.95;
  fx += mix(uAccent, uAuraB, 0.4) * edge * 1.5 * uIntensity * uGlow;
  fx += accentLit * inner;
  fx += mix(uAccent, uAuraA, 0.5) * emb * 2.6 * uIntensity;
  fx += iri * (band * 0.55 + shine * 0.45) * 0.8;   // Shimmer sweep + pointer shine, on the frame only
  col += fx * frameMask;

  // ---------------------------------------------------------------- holographic border (emissive > 1 so bloom picks it up)
  float bw = 0.034;
  float borderMask = 1.0 - smoothstep(bw - aa, bw + aa, inside);
  vec3 borderCol = mix(uAccent, iri, 0.35) * (0.95 + 0.3 * act + 0.35 * uCharge + 0.4 * uPop) * uIntensity * uGlow;
  borderCol += mix(uAccent, iri, 0.5) * (band * 2.4 + shine * 1.9) * uGlow;
  col = mix(col, borderCol, borderMask);

  // inactive cards dim the frame / backdrop only
  col *= uBright;

  // ---------------------------------------------------------------- PHOTO: true pixels, nothing applied on top
  if (uMode < 0.5) {
    vec2 wuv = p / (uCard - 2.0 * vec2(uFrame)) + 0.5;
    vec2 puv = wuv * uPhotoST.xy + uPhotoST.zw;
    vec4 ph = texture2D(uPhoto, puv);
    float inb = step(0.0, puv.x) * step(puv.x, 1.0) * step(0.0, puv.y) * step(puv.y, 1.0);
    col = mix(col, ph.rgb, ph.a * uHasPhoto * inb * winMask);
    // legibility backing for the name block only (below the body, never the face)
    col = mix(col, uVoid, (1.0 - smoothstep(0.0, 0.24, cuv.y)) * 0.85 * winMask);
  }
  vec4 lb = texture2D(uLabel, cuv);
  col = mix(col, lb.rgb, lb.a * mask);

  // ---------------------------------------------------------------- compose card + halo
  vec3 outCol = mix(haloCol, col, mask);
  float outA = max(mask, clamp(halo, 0.0, 0.85));
  gl_FragColor = vec4(outCol, outA * uOpacity);
  gl_FragColor = linearToOutputTexel(gl_FragColor);
}
