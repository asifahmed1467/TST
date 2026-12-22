/**
 * PlayerTokens — floating glowing mini-cards (jersey number + role, tier-coloured) with a pulsing ground marker,
 * ALL drawn with two InstancedMeshes (1 draw call each) regardless of player count.
 *
 *   TokenState (live, mutable; this is the seam for the Animation Engineer):
 *     position   Vector3  world XZ on the pitch (y ignored). gsap.to(token.position, { x, z }) works directly.
 *     offset     Vector3  extra displacement added on top of position (drag follow); damped to 0 by the scene.
 *     appear     0..1     drop-in / lift (0 = collapsed on the pitch)
 *     scale      number   multiplier
 *     hover, selected  0..1  smoothed highlight values (written by the scene, readable)
 *
 *   TokenVisual: { color, numberCell, roleCell, filled } — what each instance looks like. `filled=false` = empty slot
 *   (dashed hollow outline with the role label only).
 *
 *   <PlayerTokens tokens visuals uniforms cardSize pulse cards ... />
 *     cards=false renders only the pulsing ground dots (used by TacticsTeaserScene).
 *
 * Glyph atlas: 16x8 cells, 0..99 = jersey numbers, 100..112 = roles (ROLE_CELLS). Cell px by tier (SCENE_DETAIL.atlasCell).
 */
import { useEffect, useMemo } from 'react';
import type { MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending, CanvasTexture, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, LinearFilter, Matrix4, NoColorSpace,
  PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3,
} from 'three';
import { palette } from '@/motion/palette';
import type { Position } from '@/types/player';
import type { AuraUniforms } from '../uniforms';
import { shaders } from '../shaders';
import { whenFontsReady } from '../utils/cardTextures';

export interface TokenState {
  index: number;
  position: Vector3;
  offset: Vector3;
  appear: number;
  scale: number;
  hover: number;
  selected: number;
}
export interface TokenVisual { color: Color; numberCell: number; roleCell: number; filled: boolean }

export const ROLE_LIST: Position[] = ['GK', 'CB', 'LB', 'RB', 'DMF', 'CMF', 'AMF', 'LMF', 'RMF', 'LWF', 'RWF', 'SS', 'CF'];
export const ROLE_CELLS: Record<Position, number> = Object.fromEntries(ROLE_LIST.map((r, i) => [r, 100 + i])) as Record<Position, number>;
export const numberCell = (n: number) => Math.max(0, Math.min(99, Math.round(n)));

export function createToken(index: number): TokenState {
  return { index, position: new Vector3(), offset: new Vector3(), appear: 0, scale: 1, hover: 0, selected: 0 };
}

// ------------------------------------------------------------------ atlas
const COLS = 16;
const ROWS = 8;
const atlasCache = new Map<number, CanvasTexture>();

function drawAtlas(ctx: CanvasRenderingContext2D, cell: number) {
  ctx.clearRect(0, 0, COLS * cell, ROWS * cell);
  ctx.fillStyle = 'white';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 100 + ROLE_LIST.length; i++) {
    const cx = (i % COLS) * cell + cell / 2;
    const cy = Math.floor(i / COLS) * cell + cell / 2;
    const text = i < 100 ? String(i) : ROLE_LIST[i - 100];
    if (i < 100) ctx.font = `800 ${Math.round(cell * (text.length > 1 ? 0.62 : 0.78))}px "Unbounded", "Inter Tight", system-ui, sans-serif`;
    else ctx.font = `700 ${Math.round(cell * 0.46)}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.fillText(text, cx, cy + cell * 0.03);
  }
}

export function getTokenAtlas(cell: number): CanvasTexture {
  const hit = atlasCache.get(cell);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = COLS * cell;
  canvas.height = ROWS * cell;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  drawAtlas(ctx, cell);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = NoColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  atlasCache.set(cell, tex);
  whenFontsReady(() => { drawAtlas(ctx, cell); tex.needsUpdate = true; });
  return tex;
}

// ------------------------------------------------------------------ component
export interface PlayerTokensProps {
  tokens: TokenState[];
  visuals: MutableRefObject<TokenVisual[]>;
  uniforms: AuraUniforms;
  atlasCell?: number;
  /** card height in world units */
  cardSize?: number;
  /** hover height of the cards above the pitch */
  floatY?: number;
  /** ground marker pulse depth 0..1 */
  pulse?: number;
  /** ground marker radius */
  glowRadius?: number;
  cards?: boolean;
  /** slot index currently selected / hovered / drop-targeted / being dragged (-1 none) */
  selectedSlot?: MutableRefObject<number>;
  hoverSlot?: MutableRefObject<number>;
  dragSlot?: MutableRefObject<number>;
  still?: boolean;
  /** called when something is still easing so a demand frameloop keeps rendering */
  onBusy?: () => void;
}

const _m = new Matrix4();
const _q = new Quaternion();
const _p = new Vector3();
const _s = new Vector3();

export function PlayerTokens({
  tokens, visuals, uniforms, atlasCell = 128, cardSize = 0.66, floatY = 0.34, pulse = 0.5, glowRadius = 0.5, cards = true,
  selectedSlot, hoverSlot, dragSlot, still = false, onBusy,
}: PlayerTokensProps) {
  const n = tokens.length;
  const built = useMemo(() => {
    const quad = new PlaneGeometry(1, 1);
    const flat = new PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
    const attrs = (g: PlaneGeometry) => {
      const aColor = new InstancedBufferAttribute(new Float32Array(n * 3), 3); aColor.setUsage(DynamicDrawUsage);
      const aData = new InstancedBufferAttribute(new Float32Array(n * 4), 4); aData.setUsage(DynamicDrawUsage);
      const aFx = new InstancedBufferAttribute(new Float32Array(n * 2), 2); aFx.setUsage(DynamicDrawUsage);
      g.setAttribute('aColor', aColor); g.setAttribute('aData', aData); g.setAttribute('aFx', aFx);
      return { aColor, aData, aFx };
    };
    const ca = attrs(quad);
    const ga = attrs(flat);
    const cardMat = new ShaderMaterial({
      uniforms: {
        ...uniforms,
        uAtlas: { value: getTokenAtlas(atlasCell) },
        uGrid: { value: new Vector2(COLS, ROWS) },
        uVoid: { value: new Color(palette.void) },
        uSize: { value: cardSize },
      },
      vertexShader: shaders.tokenCard.vert,
      fragmentShader: shaders.tokenCard.frag,
      transparent: true, depthWrite: false, toneMapped: false,
    });
    const glowMat = new ShaderMaterial({
      uniforms: { ...uniforms, uPulse: { value: pulse } },
      vertexShader: shaders.tokenGlow.vert,
      fragmentShader: shaders.tokenGlow.frag,
      transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    });
    const cardMesh = new InstancedMesh(quad, cardMat, n);
    const glowMesh = new InstancedMesh(flat, glowMat, n);
    cardMesh.instanceMatrix.setUsage(DynamicDrawUsage);
    glowMesh.instanceMatrix.setUsage(DynamicDrawUsage);
    cardMesh.frustumCulled = false; glowMesh.frustumCulled = false;
    cardMesh.renderOrder = 6; glowMesh.renderOrder = 3;
    return { cardMesh, glowMesh, ca, ga, cardMat, glowMat };
  }, [n, uniforms, atlasCell, cardSize, pulse]);

  useEffect(() => () => {
    built.cardMesh.geometry.dispose(); built.glowMesh.geometry.dispose();
    built.cardMat.dispose(); built.glowMat.dispose();
    built.cardMesh.dispose(); built.glowMesh.dispose();
  }, [built]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const { cardMesh, glowMesh, ca, ga } = built;
    const sel = selectedSlot?.current ?? -1;
    const hov = hoverSlot?.current ?? -1;
    const drag = dragSlot?.current ?? -1;
    const t = state.clock.elapsedTime;
    let busy = false;
    for (let i = 0; i < n; i++) {
      const tk = tokens[i];
      const v = visuals.current[i];
      const k = still ? 1 : 1 - Math.exp(-10 * dt);
      const selT = i === sel ? 1 : 0;
      const hovT = i === hov || i === drag ? 1 : 0;
      tk.selected += (selT - tk.selected) * k;
      tk.hover += (hovT - tk.hover) * k;
      if (Math.abs(selT - tk.selected) > 0.002 || Math.abs(hovT - tk.hover) > 0.002) busy = true;
      const ap = tk.appear;
      const bob = still ? 0 : Math.sin(t * 1.6 + i * 1.7) * 0.035;
      const lift = (floatY + 0.14 * tk.selected + 0.08 * tk.hover) * ap + bob * ap;
      _p.set(tk.position.x + tk.offset.x, lift, tk.position.z + tk.offset.z);
      const sc = tk.scale * (0.35 + 0.65 * ap) * (1 + 0.22 * tk.selected + 0.1 * tk.hover);
      cardMesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(sc, sc, sc)));
      const gr = glowRadius * 2 * tk.scale * (0.4 + 0.6 * ap) * (1 + 0.3 * tk.selected + 0.12 * tk.hover);
      _p.set(tk.position.x + tk.offset.x, 0.012, tk.position.z + tk.offset.z);
      glowMesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(gr, 1, gr)));
      const c = v?.color ?? uniforms.uAuraB.value;
      const filled = v?.filled ? 1 : 0;
      for (const a of [ca, ga]) {
        a.aColor.setXYZ(i, c.r, c.g, c.b);
        a.aData.setXYZW(i, v?.numberCell ?? 0, v?.roleCell ?? 100, filled, tk.selected);
        a.aFx.setXY(i, tk.hover, (i * 0.137) % 1);
      }
    }
    cardMesh.instanceMatrix.needsUpdate = true; glowMesh.instanceMatrix.needsUpdate = true;
    for (const a of [ca, ga]) { a.aColor.needsUpdate = true; a.aData.needsUpdate = true; a.aFx.needsUpdate = true; }
    if (busy && onBusy) onBusy();
  });

  return (
    <group>
      <primitive object={built.glowMesh} />
      {cards && <primitive object={built.cardMesh} />}
    </group>
  );
}

export default PlayerTokens;
