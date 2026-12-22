/**
 * PlayerCard3D — holographic player card (§4.4). Rounded-rect 2:3 plane (1.4 x 2.1 world units).
 *
 * LAYERS (all in one fragment shader, src/three/shaders/holoCard.frag, §17.7 uniform contract):
 *   tier-coloured holo border (Shimmer sweep every 4-6s + pointer-following shine), jersey-number outline,
 *   photo with bottom Void Fade (photo undefined or failing -> /players/_silhouette.svg), overall badge
 *   top-left + name/position bottom (canvas texture; the DOM overlay stays the a11y source of truth),
 *   pulsing additive aura sprite (3s sine, per-card phase), back face (6 stat bars / formation / signature skill).
 *
 * PROPS
 *   player        Player (never imported from data here)
 *   active        active card: scale 1.05, full brightness, rim light, pointer tilt (max 12 deg). Inactive: 0.85, darker, translucent.
 *   layout        mutable { fade, flip } written by the parent each frame (SquadRingScene). fade 0..1 multiplies opacity
 *                 (rear-of-ring falloff); flip 0..1 is the flip progress (rotateY 0 -> 180 deg). Defaults to a private object.
 *   shared        AuraUniforms shared across cards (uTime/uAuraA/uAuraB/uIntensity/uCharge). Without it the card runs standalone
 *                 on its own clock. uAccent (tier colour) and uPointer are always per card.
 *   phase         pulse/foil phase offset in radians (default: hash of player.id).
 *   formation     preferred formation shown on the back (default club.defaultFormation).
 *   interactive   enable pointer events (default true). Hover/click are reported via onHoverChange / onSelect.
 *   still         reduced motion: no pulse / shimmer / foil drift (tilt remains, it is user driven).
 *   onHoverChange(hovered) ; onSelect(event) -> event.delta is the pointer travel in px (ignore > ~6 = drag).
 *
 * Reuses one plane geometry and one aura texture module-wide; per card: 2 ShaderMaterials (front/back) + 1 sprite material.
 * Label layer 640x960 (512x768 phones, 448x672 low tier), number 384x576 (320x480 phones), all mipmapped + max anisotropy;
 * photos are native 800x1200 (see acquirePhoto in cardTextures.ts); the back face canvas is drawn lazily on first flip.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import {
  AdditiveBlending, Color, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector2, Vector4,
} from 'three';
import type { CanvasTexture, IUniform } from 'three';
import { club } from '@/config/club.config';
import { palette, tierColor } from '@/motion/palette';
import { useEffectiveQuality } from '@/store/useAppStore';
import type { Player } from '@/types/player';
import { createAuraUniforms } from '../uniforms';
import type { AuraUniforms } from '../uniforms';
import { shaders } from '../shaders';
import {
  acquirePhoto, CARD_H, CARD_W, drawBackLabel, drawFrontLabel, drawNumber, getAuraSpriteTexture, getEmptyTexture, makeCanvasTexture,
  queueUpload, SILHOUETTE_URL, whenFontsReady,
} from '../utils/cardTextures';

export { CARD_H, CARD_W };

export interface CardLayout {
  fade: number;
  flip: number;
  /** optional continuous 0..1 front-ness (drives glow / scale while the ring drifts); falls back to `active` */
  focus?: number;
}
/** frame band around the photo window (world units): all aura effects live here and in the halo padding */
export const CARD_FRAME = 0.085;
/** padding around the card for the tier back-glow halo */
export const CARD_HALO = 0.24;
const QUAD_W = CARD_W + 2 * CARD_HALO;
const QUAD_H = CARD_H + 2 * CARD_HALO;
export const MAX_TILT = (12 * Math.PI) / 180;

const PLANE = new PlaneGeometry(1, 1);
const SIZE = new Vector2(QUAD_W, QUAD_H);
const CARD_SIZE = new Vector2(CARD_W, CARD_H);

export interface PlayerCard3DProps {
  player: Player;
  active?: boolean;
  layout?: CardLayout;
  shared?: AuraUniforms;
  phase?: number;
  formation?: string;
  interactive?: boolean;
  still?: boolean;
  /** photo load priority (lower = sooner); the scene passes the distance to the front card */
  prio?: number;
  onHoverChange?: (hovered: boolean) => void;
  onSelect?: (e: ThreeEvent<MouseEvent>) => void;
}

function hashPhase(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return (h % 6283) / 1000;
}
const ease2 = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export function PlayerCard3D({
  player, active = false, layout, shared, phase, formation, interactive = true, still = false, prio = 0, onHoverChange, onSelect,
}: PlayerCard3DProps) {
  const tier = useEffectiveQuality();
  const invalidate = useThree((s) => s.invalidate);
  const own = useRef<CardLayout>({ fade: 1, flip: 0 });
  const lay = layout ?? own.current;
  const ph = phase ?? hashPhase(player.id);
  const accentHex = tierColor[player.tier];
  const small = tier === 'low' || (typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches);
  // label / number layers are drawn at (or above) the on-screen device resolution: name + OVR text stay razor sharp
  const LW = tier === 'low' ? 448 : small ? 512 : 640;
  const LH = Math.round((LW * 3) / 2);
  const NW = small ? 320 : 384;
  const NH = Math.round((NW * 3) / 2);
  // photos: native 800x1200 (only the low tier pre-shrinks, with high-quality smoothing)
  const photoMaxH = tier === 'low' ? 900 : 0;
  const prioRef = useRef(prio);
  prioRef.current = prio;

  // ---- uniforms ----
  const base = useMemo(() => {
    const u = createAuraUniforms(accentHex);
    if (shared) { u.uTime = shared.uTime; u.uAuraA = shared.uAuraA; u.uAuraB = shared.uAuraB; u.uIntensity = shared.uIntensity; u.uCharge = shared.uCharge; }
    return u;
  }, [shared, accentHex]);

  const dyn = useMemo(
    () => ({
      uActive: { value: 0 }, uHover: { value: 0 }, uSweep: { value: -1 }, uBright: { value: 0.6 },
      uOpacity: { value: 0.7 }, uRim: { value: player.tier === 'legend' ? 1.5 : 1 }, uPhase: { value: ph },
      uSize: { value: SIZE }, uCard: { value: CARD_SIZE }, uFrame: { value: CARD_FRAME }, uPop: { value: 0 }, uVoid: { value: new Color(palette.void) }, uPhotoST: { value: new Vector4(1, 1, 0, 0) },
      uHasPhoto: { value: 0 }, uGlow: { value: 1.8 },
    }),
    [ph, player.tier],
  );

  const mats = useMemo(() => {
    const mk = (mode: number) =>
      new ShaderMaterial({
        uniforms: {
          ...(base as unknown as Record<string, IUniform>), ...dyn,
          uMode: { value: mode }, uPhoto: { value: getEmptyTexture() }, uNumber: { value: getEmptyTexture() },
          uLabel: { value: getEmptyTexture() },
        },
        vertexShader: shaders.holoCard.vert,
        fragmentShader: shaders.holoCard.frag,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      });
    return { front: mk(0), back: mk(1) };
  }, [base, dyn]);

  const auraMat = useMemo(
    () =>
      new MeshBasicMaterial({
        map: getAuraSpriteTexture(), color: new Color(accentHex).multiplyScalar(1.5), transparent: true, opacity: 0.3,
        depthWrite: false, blending: AdditiveBlending, toneMapped: false,
      }),
    [accentHex],
  );

  useEffect(() => () => { mats.front.dispose(); mats.back.dispose(); }, [mats]);
  useEffect(() => () => auraMat.dispose(), [auraMat]);

  // ---- canvas layers (front label + number now, back lazily) ----
  const layers = useRef<{ number?: CanvasTexture; label?: CanvasTexture; back?: CanvasTexture; backDrawn: boolean }>({ backDrawn: false });
  useEffect(() => {
    const num = makeCanvasTexture(NW, NH, true);
    const lab = makeCanvasTexture(LW, LH, true);
    const draw = () => {
      drawNumber(num.ctx, NW, NH, player);
      drawFrontLabel(lab.ctx, LW, LH, player);
      num.texture.needsUpdate = true;
      lab.texture.needsUpdate = true;
      queueUpload(num.texture);
      queueUpload(lab.texture);
      invalidate();
    };
    draw();
    const off = whenFontsReady(draw);
    const L = layers.current;
    L.number = num.texture;
    L.label = lab.texture;
    L.backDrawn = false;
    mats.front.uniforms.uNumber.value = num.texture;
    mats.front.uniforms.uLabel.value = lab.texture;
    return () => {
      off();
      num.texture.dispose();
      lab.texture.dispose();
      L.back?.dispose();
      L.back = undefined;
      mats.front.uniforms.uNumber.value = getEmptyTexture();
      mats.front.uniforms.uLabel.value = getEmptyTexture();
      mats.back.uniforms.uLabel.value = getEmptyTexture();
    };
  }, [player, LW, LH, NW, NH, mats, invalidate]);

  // photo -> uniforms. The texture is acquired (refcounted), loaded + uploaded to the GPU before it is needed, and the
  // callback only fires once it is resident; the shader then fades it in (no React state, no blurry placeholder).
  const photoGoal = useRef(0);
  useEffect(() => {
    photoGoal.current = 0;
    dyn.uHasPhoto.value = 0;
    mats.front.uniforms.uPhoto.value = getEmptyTexture();
    const rel = acquirePhoto(player.photo || SILHOUETTE_URL, photoMaxH, prioRef.current, (p) => {
      const ca = (CARD_W - 2 * CARD_FRAME) / (CARD_H - 2 * CARD_FRAME);
      const sx = p.aspect > ca ? ca / p.aspect : 1;
      const sy = p.aspect > ca ? 1 : p.aspect / ca;
      dyn.uPhotoST.value.set(sx, sy, (1 - sx) / 2, 1 - sy); // cover fit anchored to the top so heads stay in frame
      mats.front.uniforms.uPhoto.value = p.texture;
      photoGoal.current = p.isFallback ? 0.55 : 1; // placeholder lets the number outline show through
      invalidate();
    });
    return () => {
      rel();
      mats.front.uniforms.uPhoto.value = getEmptyTexture();
    };
  }, [player.photo, photoMaxH, dyn, mats, invalidate]);

  // ---- per-frame state ----
  const root = useRef<Group>(null);
  const flipG = useRef<Group>(null);
  const aura = useRef<Mesh>(null);
  const frontM = useRef<Mesh>(null);
  const backM = useRef<Mesh>(null);
  const st = useRef({
    act: 0, hover: 0, pop: 0, wasActive: false, scale: 0.85, px: 0, py: 0, tx: 0, ty: 0, hovering: false,
    next: 2 + ((ph * 1.7) % 3), start: -10,
  });
  const pTarget = useRef(new Vector2());

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const s = st.current;
    if (!shared) base.uTime.value = state.clock.elapsedTime;
    const t = base.uTime.value;
    const flip = lay.flip;

    const focus = lay.focus ?? (active ? 1 : 0);
    const isFront = lay.focus !== undefined ? focus > 0.55 : active;
    dyn.uHasPhoto.value = MathUtils.damp(dyn.uHasPhoto.value, photoGoal.current, 7, dt);
    if (isFront && !s.wasActive && !still) {
      s.pop = 1; // glow / scale pop + a light sweep when this card becomes the front card
      s.start = t; s.next = t + 1.2 + 4 + Math.random() * 2;
    }
    s.wasActive = isFront;
    s.pop = still ? 0 : Math.max(0, s.pop - dt / 0.9);
    const popK = Math.sin(Math.PI * (1 - s.pop));
    s.act = MathUtils.damp(s.act, focus, 5, dt);
    s.hover = MathUtils.damp(s.hover, s.hovering && isFront ? 1 : 0, 6, dt);
    s.scale = MathUtils.damp(s.scale, 0.85 + 0.2 * focus, 5, dt);
    const trackX = s.hovering && isFront ? pTarget.current.x : 0;
    const trackY = s.hovering && isFront ? pTarget.current.y : 0;
    s.px = MathUtils.damp(s.px, trackX, 8, dt);
    s.py = MathUtils.damp(s.py, trackY, 8, dt);

    // Shimmer: 1.2s diagonal sweep every 4-6s (random), only on visible cards
    let sweep = -1;
    if (!still && lay.fade > 0.2) {
      if (t >= s.next) { s.start = t; s.next = t + 1.2 + 4 + Math.random() * 2; }
      const p = (t - s.start) / 1.2;
      if (p >= 0 && p <= 1) sweep = ease2(p);
    }
    dyn.uSweep.value = sweep;
    dyn.uActive.value = s.act;
    dyn.uPop.value = popK;
    dyn.uHover.value = s.hover;
    dyn.uBright.value = 0.6 + 0.4 * s.act;
    dyn.uOpacity.value = (0.92 + 0.08 * s.act) * lay.fade; // photos stay readable on neighbours; depth fade comes from lay.fade
    base.uPointer.value.set(s.px, s.py);

    if (root.current) {
      root.current.scale.setScalar(s.scale * (1 + 0.045 * popK));
      root.current.rotation.set(-s.py * MAX_TILT, s.px * MAX_TILT, 0);
      root.current.position.z = Math.sin(flip * Math.PI) * 0.35; // lift mid-flip
    }
    if (flipG.current) flipG.current.rotation.y = flip * Math.PI;
    // draw only the face that can be seen (halves the draw calls of resting cards)
    if (frontM.current) frontM.current.visible = flip < 0.5;
    if (backM.current) backM.current.visible = flip > 0.01;

    // lazily draw the back face the first time it is needed
    const L = layers.current;
    if (flip > 0.01 && !L.backDrawn) {
      const b = makeCanvasTexture(LW, LH, true);
      drawBackLabel(b.ctx, LW, LH, player, formation ?? club.defaultFormation);
      b.texture.needsUpdate = true;
      L.back = b.texture;
      L.backDrawn = true;
      mats.back.uniforms.uLabel.value = b.texture;
      whenFontsReady(() => {
        drawBackLabel(b.ctx, LW, LH, player, formation ?? club.defaultFormation);
        b.texture.needsUpdate = true;
        invalidate();
      });
    }

    // aura sprite: 3s sine, per-card phase; stronger when active
    if (aura.current) {
      const pulse = still ? 0.5 : 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 3 + ph);
      const tierBoost = player.tier === 'legend' ? 1.3 : 1;
      auraMat.opacity = (0.2 + 0.26 * pulse + 0.25 * popK) * (0.3 + 0.9 * s.act) * tierBoost * lay.fade;
      const k = 1 + 0.04 * pulse;
      aura.current.scale.set(CARD_W * 2.1 * k, CARD_H * 1.6 * k, 1);
      aura.current.visible = auraMat.opacity > 0.01 && (s.act > 0.06 || !small);
    }

    const settling =
      s.pop > 0 || Math.abs(s.act - focus) > 0.002 || Math.abs(s.px - trackX) > 0.002 || Math.abs(s.py - trackY) > 0.002 ||
      Math.abs(s.scale - (0.85 + 0.2 * focus)) > 0.002 || s.hover > 0.002 || sweep >= 0 ||
      Math.abs(dyn.uHasPhoto.value - photoGoal.current) > 0.003;
    if (settling) invalidate();
  });

  // ---- events ----
  const move = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    if (e.uv) pTarget.current.set(MathUtils.clamp((e.uv.x * 2 - 1) * (QUAD_W / CARD_W), -1, 1), MathUtils.clamp((e.uv.y * 2 - 1) * (QUAD_H / CARD_H), -1, 1));
    invalidate();
  };
  const over = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    st.current.hovering = true;
    onHoverChange?.(true);
    invalidate();
  };
  const out = () => {
    if (!interactive) return;
    st.current.hovering = false;
    onHoverChange?.(false);
    invalidate();
  };
  const click = (e: ThreeEvent<MouseEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    onSelect?.(e);
  };
  const ev = interactive
    ? { onPointerMove: move, onPointerOver: over, onPointerOut: out, onClick: click }
    : {};

  return (
    <group ref={root}>
      <mesh ref={aura} geometry={PLANE} material={auraMat} position={[0, 0, -0.06]} renderOrder={-1} />
      <group ref={flipG}>
        <mesh ref={frontM} geometry={PLANE} material={mats.front} scale={[QUAD_W, QUAD_H, 1]} {...ev} />
        <mesh ref={backM} geometry={PLANE} material={mats.back} visible={false} scale={[QUAD_W, QUAD_H, 1]} rotation={[0, Math.PI, 0]} {...ev} />
      </group>
    </group>
  );
}

export default PlayerCard3D;
