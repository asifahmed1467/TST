// Aura Motion & Color Bible §17.5 — owned by animation-engineer after Wave 0.
export const ease = {
  aura: 'power3.out', // default entrances
  surge: 'expo.out', // explosive reveals, shockwaves
  glide: 'power2.inOut', // camera moves, carousel snaps
  breathe: 'sine.inOut', // infinite idle loops
} as const;

export const easeBezier = {
  aura: [0.22, 1, 0.36, 1],
  surge: [0.16, 1, 0.3, 1],
  glide: [0.65, 0, 0.35, 1],
  breathe: [0.37, 0, 0.63, 1],
} as const;

export const dur = {
  tick: 0.15,
  micro: 0.25,
  ui: 0.5,
  reveal: 0.9,
  cinematic: 1.4,
  breathe: 3.2,
  drift: 12,
} as const;

export const stagger = { letters: 0.025, words: 0.06, cards: 0.08 } as const;

// ---------------------------------------------------------------------------
// Extensions (animation-engineer). §17.5 above is untouched; everything the
// primitives need that isn't a bare duration/ease lives here so no component
// ever hard-codes a magic number.
// ---------------------------------------------------------------------------

/** The ONLY non-eased ease: infinite rotation loops (§17.5 allows linear for these). */
export const easeLoop = 'none' as const;

/** Scrubbed timelines map scroll 1:1 (smoothing comes from `scrub: fxScroll.scrub`), so their inner ease is 'none'. */
export const easeScrub = 'none' as const;

/** Extra durations derived from §17.6 (seconds). */
export const durFx = {
  shimmer: 1.2, // diagonal light sweep
  flash: 0.06, // 60ms surge flash
  wipe: 0.7, // aura wipe total
  wipeHalf: 0.26, // cover / reveal
  press: 0.18, // press-in
  count: 1.6, // stats count-up (§4.5)
  loaderFlash: 0.08, // 80ms loader white flash (§4.1)
  follow: 0.4, // pointer-follow catch-up (shimmer band)
} as const;

/** Signature-motion parameters (§17.6). */
export const fx = {
  breathe: { scale: 1.03, glowMin: 0.8, glowMax: 1 },
  charge: { glow: 1.25, intensity: 2, particleSpeed: 2.5, jitterPx: 1.5, scale: 1.02 },
  surge: { ringScale: 4, ringFrom: 0, flashOpacity: 0.15, intensityPeak: 2 },
  ignite: { y: 40, blurPx: 12, brightness: 0.3, peak: 1.35 },
  shimmer: { gapMin: 4, gapMax: 6, bandWidthPct: 38, lineWidthPct: 22, skewDeg: -18 },
  drift: { rise: 140, sway: 18 },
  /** Orbit revolution periods (seconds): 20-40s per revolution, different per ring. */
  orbit: { fast: 20, mid: 30, slow: 40 },
  magnetic: { strength: 0.35, labelBoost: 1.6, field: 12 },
  cursor: { dot: 6, ring: 38, ringHover: 2.1, lerp: 0.2, dotLerp: 0.6 },
  lenis: { lerp: 0.09 },
  /** Reduced-motion fade duration (opacity only). */
  reducedFade: 0.25,
} as const;

export type EaseName = keyof typeof ease;

/** Scroll choreography parameters (animation-engineer, Wave 2). */
export const fxScroll = {
  /** ScrollTrigger scrub smoothing (seconds of catch-up). */
  scrub: 0.8,
  /** Relative length of a scrubbed timeline (progress units, not seconds). */
  span: 1,
  /** Hero overlay finishes fading at this fraction of the scroll-out. */
  heroFadeAt: 0.55,
  heroRisePct: -14,
  /** Manifesto pin length, % of viewport height per 10 words (min total 120). */
  manifestoPinPer10Words: 45,
  manifestoMinPin: 120,
  manifestoDim: 0.12,
  /** Start line for once-only reveals. */
  revealStart: 'top 82%',
} as const;

/** Squad ring controller (drag / inertia / snap / auto-rotate). */
export const fxRing = {
  /** Pixels of drag per card step. */
  dragPx: 240,
  /** Seconds of release velocity projected into the snap target. */
  inertia: 0.32,
  /** Max cards a single fling can travel. */
  maxFling: 4,
  /** Drag distance before a press counts as a drag (px). */
  dragThreshold: 6,
  /** Idle seconds before auto-rotate starts; seconds between auto steps. */
  idle: 4,
  autoEvery: 3.2,
  /** Mirrors ARC_MAX in SquadRingScene: this many cards or fewer are fanned (no wrap-around). */
  arcMax: 3,
  /** +1 / -1: sign mapping card index to scene rotation (radians). Verified +1 against SquadRingScene (rotation = p * 2PI/n, card i front at p = i). */
  direction: 1,
  /** Entrance spin sweeps this many radians before settling. */
  entranceSpin: Math.PI * 0.75,
} as const;

/** Loader (§4.1). */
export const fxLoader = {
  ringRadius: 46,
  /** Counter never runs faster than this (seconds for 0 -> 100), so it reads as a charge. */
  minRamp: 1.1,
  /** Hard cap: finish even if some asset never reports (seconds since mount). */
  hardCap: 7,
  /** Wait this long after the 3D chunk for texture requests to start (seconds). */
  settle: 0.8,
  particles: 44,
  burstRadius: 46, // vmin
  storageKey: 'aura.loader.seen',
} as const;

/** Formation change (§5.3): tokens travel along quadratic curves, 0.9s (dur.reveal), staggered. */
export const fxFormation = {
  /** Control-point offset as a fraction of the travel distance (perpendicular bow). */
  curve: 0.22,
  /** Reduced motion: tokens dip to this opacity while their position snaps. */
  fadeDip: 0,
} as const;

/** Trophy cabinet hover / select (§5.4). */
export const fxTrophy = {
  /** DOM card lift (px) and tilt (deg). */
  liftPx: 14,
  tiltDeg: 7,
  perspective: 900,
  /** Seconds per revolution of the hovered trophy. */
  spinPeriod: fx.orbit.fast,
  /** Spotlight intensity 0..1 for idle / hovered / dimmed (others while one is selected). */
  spotIdle: 0.45,
  spotHover: 1,
  spotDim: 0.25,
} as const;

/** Achievements timeline (§5.4): line draw + node light-up. */
export const fxTimeline = {
  nodeOpacity: 0.3,
  nodeBrightness: 0.5,
  /** Slide distance (px) of a node's card as it enters. */
  cardShift: 28,
  /** Node lights when it crosses this viewport line. */
  nodeStart: 'top 55%',
  ringSize: 44,
} as const;

/** Portal (JoinCTA / 3D Portal) hover + press (§4.10). */
export const fxPortal = {
  /** Orbit timeScale on hover (= particle speed multiplier of Charge) and on press. */
  hoverSpeed: fx.charge.particleSpeed,
  pressSpeed: 4,
} as const;

// ---------------------------------------------------------------------------
// Cinematic layer + mobile tuning (animation-engineer, Wave 5). Durations / eases above only.
// ---------------------------------------------------------------------------

/** Touch / small-screen tier: less scrub work, fewer simultaneous timelines, no pointer-only effects. */
export const fxMobile = {
  /** Viewport width (px) at or below which the mobile tier applies (also any coarse pointer). */
  maxWidth: 820,
  /** Scrub smoothing on mobile (seconds). Lower = less per-frame catch-up work. */
  scrub: 0.25,
  /** Debounce (ms) for batched ScrollTrigger refreshes. */
  refreshDebounce: 140,
} as const;

/** Section choreography (parallax, staggered reveals, flashes, progress). */
export const fxCinema = {
  /** Heading block parallax in yPercent over the section's pass (desktop only). */
  headParallax: { eyebrow: -10, title: -16, lead: -8 },
  /** Decor layers: yPercent per depth index (desktop only). */
  layerDepth: [-6, -10, -14],
  /** Staggered reveal start line. */
  revealStart: 'top 86%',
  /** Slide distance (px) of heading parts on reveal. */
  headShift: 28,
  /** Section aura flash: where the section top crosses (viewport fraction) and its peak opacity. */
  flashLine: 'top 72%',
  flashPeak: 0.9,
  /** Card tilt (deg) / perspective (px) / max card size that qualifies (px). */
  tilt: { deg: 6, perspective: 900, maxW: 640, maxH: 520, scale: 1.012 },
  /** Marquee: seconds per loop at rest; scroll-velocity gain on speed and skew (deg per 1000 px/s, clamped). */
  marquee: { period: 46, velocityGain: 0.0016, skewPer1000: 4, skewMax: 9, rowGap: 0.2 },
  /** Cursor aura follower + trail. */
  trail: { count: 6, glow: 220, lerp: 0.085, trailLerp: 0.14, opacity: 0.5, size: 10 },
  /** Page-transition extras. */
  wipe: { glowBand: 0.45, underHold: 0.05 },
} as const;

// ---------------------------------------------------------------------------
// Scroll-scrubbed 3D hero + depth sections + page aura sky (animation-engineer, Wave 6).
// All eases are 'none' (scrub maps 1:1; smoothing comes from `scrub`). Transform/opacity only.
// ---------------------------------------------------------------------------
export const fxHero = {
  /** Hero pin length in viewport heights (sticky runway), phone / desktop. */
  pinVh: { mobile: 1.7, desktop: 2 },
  /** Scrub smoothing (s) for the hero (a touch heavier than other scrubs = weighty, cinematic). */
  scrub: { mobile: 0.7, desktop: 0.9 },
  /** CSS perspective (px) of the hero stage. */
  perspective: 900,
  /** Title words: depth travel (px), tilt (deg), stagger across the pin (progress units). */
  title: { z: 260, rotX: -14, rotY: 18, scale: 1.12, stagger: 0.05 },
  /** Aura rings: start tilt (deg), end tilt, scale range, z travel; per-ring depth multiplier lives in markup (data-depth). */
  ring: { rotX: [68, 14], rotY: [0, 40], scale: [0.55, 1.9], z: 160 },
  /** Orbit marks: counter-rotation (deg) over the pin and z travel (px). */
  orbit: { rotZ: 200, z: 220 },
  /** Parallax layers: y travel in vh, top of the stack moves most (mark/title), CTAs least, so gaps widen and never overlap. */
  layerVh: [-8, -14, -26],
  /** Glow intensity range (opacity) and charge point (progress). */
  glow: { from: 0.14, peak: 1, at: 0.62 },
  /** Progress at which the whole stage starts to dissolve and release to the next section. */
  releaseAt: 0.8,
} as const;

export const fxDepth = {
  /** Section enters like a card flipping up out of the void. */
  enter: { rotX: -34, z: -260, y: 70, perspective: 1000, start: 'top 98%', end: 'top 38%' },
  /** Children stagger inside the enter range (progress units, y px, z px). */
  child: { y: 46, z: -60, stagger: 0.12, max: 6 },
  /** Subtle depth drift of the content plane while the section passes (deg / px). */
  drift: { rotX: -3.2, z: 24 },
  /** Page aura sky: hue stops down the page (violet -> cyan -> magenta -> gold), peak opacity and parallax (vh). */
  sky: { peak: 0.9, base: 0.35, span: 0.36, driftVh: -14 },
} as const;
