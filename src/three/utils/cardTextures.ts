// Texture helpers shared by PlayerCard3D and AuraFlame: image loading with silhouette fallback,
// canvas-drawn label / number / stats layers, and the shared aura sprite. DOM stays the a11y source of truth.
import { useEffect, useState } from 'react';
import { CanvasTexture, ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, SRGBColorSpace, Texture } from 'three';
import type { WebGLRenderer } from 'three';
import { palette, tierColor } from '@/motion/palette';
import type { Player } from '@/types/player';

export const SILHOUETTE_URL = '/players/_silhouette.svg';
/** Card size in world units (aspect 2:3). */
export const CARD_W = 1.4;
export const CARD_H = 2.1;

const FONT_NUM = "'JetBrains Mono', ui-monospace, monospace";
const FONT_DISPLAY = "Unbounded, 'Inter Tight', system-ui, sans-serif";

export interface ImageTex { texture: Texture; aspect: number; isFallback: boolean }

const imageCache = new Map<string, Promise<ImageTex | null>>();

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') return resolve(null);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Loads + downsizes an image into a CanvasTexture (SVG-safe: drawn at an explicit size). Cached. */
export function loadImageTexture(url: string, maxH: number, svgSize?: [number, number]): Promise<ImageTex | null> {
  const key = `${url}@${maxH}`;
  const hit = imageCache.get(key);
  if (hit) return hit;
  const p = loadImage(url).then((img) => {
    if (!img) return null;
    const isSvg = /\.svg(\?|$)/i.test(url);
    const nw = isSvg || !img.naturalWidth ? (svgSize?.[0] ?? 800) : img.naturalWidth;
    const nh = isSvg || !img.naturalHeight ? (svgSize?.[1] ?? 1200) : img.naturalHeight;
    const h = Math.min(maxH, nh);
    const w = Math.max(1, Math.round((h * nw) / nh));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')?.drawImage(img, 0, 0, w, h);
    const texture = new CanvasTexture(c);
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
    texture.anisotropy = 4;
    return { texture, aspect: w / h, isFallback: false };
  });
  imageCache.set(key, p);
  return p;
}

// Reference-counted residency: photo textures are disposed (GPU + CPU canvas) a few seconds after the last card using
// them unmounts, so a 45+ player ring keeps only the visible arc resident.
const refs = new Map<string, number>();
const RELEASE_MS = 4000;
function acquire(url: string, maxH: number) {
  const key = `${url}@${maxH}`;
  refs.set(key, (refs.get(key) ?? 0) + 1);
}
function release(url: string, maxH: number) {
  const key = `${url}@${maxH}`;
  const left = (refs.get(key) ?? 1) - 1;
  refs.set(key, left);
  if (left > 0) return;
  setTimeout(() => {
    if ((refs.get(key) ?? 0) > 0) return;
    refs.delete(key);
    const hit = imageCache.get(key);
    imageCache.delete(key);
    void hit?.then((r) => r?.texture.dispose());
  }, RELEASE_MS);
}

/** Photo -> texture; falls back to the placeholder silhouette when undefined or failing to load. */
export function useImageTexture(url: string | undefined, maxH: number): ImageTex | null {
  const [res, setRes] = useState<ImageTex | null>(null);
  useEffect(() => {
    let alive = true;
    const held = url ? [url, SILHOUETTE_URL] : [SILHOUETTE_URL];
    held.forEach((u) => acquire(u, maxH));
    (async () => {
      let r: ImageTex | null = null;
      if (url) r = await loadImageTexture(url, maxH);
      if (!r) {
        r = await loadImageTexture(SILHOUETTE_URL, maxH);
        if (r) r = { ...r, isFallback: true };
      }
      if (alive) setRes(r);
    })();
    return () => { alive = false; held.forEach((u) => release(u, maxH)); };
  }, [url, maxH]);
  return res;
}

let emptyTex: DataTexture | null = null;
/** 1x1 transparent texture used before real layers exist. */
export function getEmptyTexture(): DataTexture {
  if (!emptyTex) {
    emptyTex = new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, RGBAFormat);
    emptyTex.needsUpdate = true;
  }
  return emptyTex;
}

let auraTex: CanvasTexture | null = null;
/** Shared soft radial sprite (white, alpha falloff); tint with material.color. */
export function getAuraSpriteTexture(): CanvasTexture {
  if (!auraTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    if (g) {
      const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      // gaussian-ish falloff, reaches exactly 0 well before the edge so no hard rim ever shows
      grd.addColorStop(0, 'rgba(255,255,255,1)');
      grd.addColorStop(0.15, 'rgba(255,255,255,0.62)');
      grd.addColorStop(0.35, 'rgba(255,255,255,0.26)');
      grd.addColorStop(0.55, 'rgba(255,255,255,0.08)');
      grd.addColorStop(0.78, 'rgba(255,255,255,0.015)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 128, 128);
    }
    auraTex = new CanvasTexture(c);
    auraTex.minFilter = LinearFilter;
    auraTex.generateMipmaps = false;
  }
  return auraTex;
}

let fadeTex: CanvasTexture | null = null;
/** Vertical alpha ramp (green channel) used as alphaMap for photo Void Fade. */
export function getVoidFadeTexture(): CanvasTexture {
  if (!fadeTex) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 256;
    const g = c.getContext('2d');
    if (g) {
      const grd = g.createLinearGradient(0, 0, 0, 256); // canvas y=0 is the top of the photo
      grd.addColorStop(0, 'rgb(255,255,255)');
      grd.addColorStop(0.6, 'rgb(255,255,255)');
      grd.addColorStop(1, 'rgb(0,0,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 4, 256);
    }
    fadeTex = new CanvasTexture(c);
    fadeTex.generateMipmaps = false;
    fadeTex.minFilter = LinearFilter;
  }
  return fadeTex;
}

/** Set once from the renderer (Rig) so every sampled layer gets the hardware max (angled ring cards stay crisp). */
let maxAnisotropy = 8;
export function setMaxAnisotropy(v: number): void { maxAnisotropy = Math.max(1, v); }

export function makeCanvasTexture(w: number, h: number, mipmaps = false): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; texture: CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  if (mipmaps) {
    texture.minFilter = LinearMipmapLinearFilter;
    texture.anisotropy = maxAnisotropy;
  } else {
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
  }
  return { canvas, ctx, texture };
}

/** Run `cb` once webfonts have settled so canvas text uses the real faces. */
export function whenFontsReady(cb: () => void): () => void {
  let alive = true;
  const fonts = (typeof document !== 'undefined' ? document.fonts : undefined) as FontFaceSet | undefined;
  fonts?.ready.then(() => { if (alive) cb(); }).catch(() => undefined);
  return () => { alive = false; };
}

const tierHex = (p: Player) => tierColor[p.tier];

function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight: string, family: string): number {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > maxW && s > 14) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  return s;
}

/** Giant outlined jersey number (alpha only; shader tints it with the tier colour). */
export function drawNumber(ctx: CanvasRenderingContext2D, w: number, h: number, player: Player): void {
  ctx.clearRect(0, 0, w, h);
  const text = String(player.jerseyNumber);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const size = fitText(ctx, text, w * 0.92, h * 0.5, '800', FONT_NUM);
  ctx.font = `800 ${size}px ${FONT_NUM}`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, w / 90);
  ctx.strokeStyle = '#ffffff';
  ctx.strokeText(text, w / 2, h * 0.4);
}

/** Front label: overall badge top-left, name + position at the bottom. Base design grid 512x768. */
export function drawFrontLabel(ctx: CanvasRenderingContext2D, w: number, h: number, player: Player): void {
  const k = w / 512;
  const accent = tierHex(player);
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.scale(k, (h / 768) );
  // badge
  ctx.beginPath();
  ctx.arc(66, 82, 44, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(5,3,10,0.72)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = accent;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.textHi;
  ctx.font = `800 40px ${FONT_NUM}`;
  ctx.fillText(String(player.overall), 66, 78);
  ctx.font = `600 12px ${FONT_NUM}`;
  ctx.fillStyle = accent;
  ctx.fillText('OVR', 66, 104);

  // name + position
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  ctx.fillStyle = palette.textHi;
  ctx.textBaseline = 'alphabetic';
  const name = player.name.toUpperCase();
  const fs = fitText(ctx, name, 440, 40, '700', FONT_DISPLAY);
  ctx.font = `700 ${fs}px ${FONT_DISPLAY}`;
  ctx.fillText(name, 256, 676);
  ctx.shadowBlur = 12;
  ctx.fillStyle = accent;
  ctx.font = `700 24px ${FONT_NUM}`;
  ctx.fillText(`${player.position}  ·  #${player.jerseyNumber}`, 256, 718);
  ctx.restore();
}

const STAT_ROWS: Array<[string, keyof Player['stats']]> = [
  ['PAC', 'pace'], ['SHO', 'shooting'], ['PAS', 'passing'],
  ['DRI', 'dribbling'], ['DEF', 'defending'], ['PHY', 'physical'],
];

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const wd of words) {
    const t = line ? `${line} ${wd}` : wd;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = wd; } else line = t;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

/** Back label: 6 stat bars, preferred formation, signature skill. */
export function drawBackLabel(ctx: CanvasRenderingContext2D, w: number, h: number, player: Player, formation?: string): void {
  const k = w / 512;
  const accent = tierHex(player);
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.scale(k, h / 768);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.shadowColor = accent;
  ctx.shadowBlur = 14;
  ctx.fillStyle = palette.textHi;
  const nm = player.name.toUpperCase();
  const fs = fitText(ctx, nm, 420, 30, '700', FONT_DISPLAY);
  ctx.font = `700 ${fs}px ${FONT_DISPLAY}`;
  ctx.fillText(nm, 256, 72);
  ctx.shadowBlur = 0;
  ctx.fillStyle = accent;
  ctx.font = `600 18px ${FONT_NUM}`;
  ctx.fillText(`${player.position}  ·  OVR ${player.overall}`, 256, 112);

  ctx.textAlign = 'left';
  STAT_ROWS.forEach(([label, key], i) => {
    const y = 175 + i * 52;
    const v = Math.max(0, Math.min(100, player.stats[key]));
    ctx.fillStyle = palette.textMid;
    ctx.font = `700 20px ${FONT_NUM}`;
    ctx.fillText(label, 52, y);
    // track
    ctx.fillStyle = 'rgba(244,241,255,0.09)';
    ctx.beginPath();
    ctx.roundRect(120, y - 8, 290, 16, 8);
    ctx.fill();
    // fill: Plasma
    const grd = ctx.createLinearGradient(120, 0, 410, 0);
    grd.addColorStop(0, palette.aura1);
    grd.addColorStop(1, accent);
    ctx.fillStyle = grd;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(120, y - 8, Math.max(16, (290 * v) / 100), 16, 8);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = palette.textHi;
    ctx.font = `800 22px ${FONT_NUM}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(v), 462, y);
    ctx.textAlign = 'left';
  });

  ctx.fillStyle = palette.textLow;
  ctx.font = `600 14px ${FONT_NUM}`;
  ctx.fillText('FORMATION', 52, 520);
  ctx.fillStyle = palette.textHi;
  ctx.font = `800 30px ${FONT_NUM}`;
  ctx.fillText(formation ?? '4-3-3', 52, 552);

  ctx.fillStyle = palette.textLow;
  ctx.font = `600 14px ${FONT_NUM}`;
  ctx.fillText('SIGNATURE SKILL', 52, 600);
  ctx.fillStyle = accent;
  ctx.font = `700 22px ${FONT_DISPLAY}`;
  const lines = wrap(ctx, player.signatureSkill ?? player.playStyle ?? '—', 410);
  lines.forEach((ln, i) => ctx.fillText(ln, 52, 634 + i * 28));
  ctx.restore();
}

let featherTex: CanvasTexture | null = null;
/** Soft rounded-rect alpha (green channel) for opaque photos so rectangular edges never read as hard lines. */
export function getFeatherTexture(): CanvasTexture {
  if (!featherTex) {
    const W = 64, H = 96;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    if (g) {
      const img = g.createImageData(W, H);
      const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const u = x / (W - 1), v = y / (H - 1);
          const a = sm(0, 0.16, u) * sm(1, 0.84, u) * sm(0, 0.1, v) * sm(1, 0.55, v);
          const i = (y * W + x) * 4;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(a * 255);
          img.data[i + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
    }
    featherTex = new CanvasTexture(c);
    featherTex.generateMipmaps = false;
    featherTex.minFilter = LinearFilter;
  }
  return featherTex;
}

// ====================================================================================================
// Squad card photos: crisp, refcounted, progressively loaded, uploaded to the GPU one at a time BEFORE they are visible.
//  - native resolution (800x1200 source) unless `maxH` asks for a downscale (low tier); full mip chain + max anisotropy
//    + sRGB: the texture is minified with trilinear/anisotropic filtering instead of a canvas pre-shrink.
//  - nearest cards load first (lower `prio` = sooner), max 3 requests in flight; image.decode() runs off the main thread.
//  - no low-res placeholder: the card shows its frame + number until the sharp texture is on the GPU, then fades the
//    photo in (so there is never a blurry flash).
//  - uploads: `flushUploads(gl)` (called from the scene's useFrame) uploads at most ~3 ms worth of textures per frame
//    via renderer.initTexture, so nothing is uploaded lazily in the middle of a rotation.
// ====================================================================================================
export interface CardPhoto { texture: Texture; aspect: number; isFallback: boolean }
type PhotoCb = (p: CardPhoto) => void;
interface PhotoEntry {
  key: string; url: string; maxH: number; refs: number; prio: number;
  result: CardPhoto | null; uploaded: boolean; waiters: Set<PhotoCb>; started: boolean;
  dropTimer: ReturnType<typeof setTimeout> | null; releaseFallback: (() => void) | null;
}
const photoCache = new Map<string, PhotoEntry>();
const photoQueue: PhotoEntry[] = [];
let inflight = 0;
const MAX_INFLIGHT = 3;
const uploadQueue: Array<{ tex: Texture; entry?: PhotoEntry }> = [];

/** Queue any texture (labels, numbers) for a pre-visibility GPU upload. */
export function queueUpload(tex: Texture): void {
  if (!uploadQueue.some((u) => u.tex === tex)) uploadQueue.push({ tex });
}

/** Upload queued textures; call once per frame from useFrame. Returns true while work remains. */
export function flushUploads(gl: WebGLRenderer, budgetMs = 3): boolean {
  if (!uploadQueue.length) return false;
  const t0 = performance.now();
  while (uploadQueue.length) {
    const u = uploadQueue.shift()!;
    gl.initTexture(u.tex);
    if (u.entry) {
      u.entry.uploaded = true;
      if (u.entry.result) u.entry.waiters.forEach((cb) => cb(u.entry!.result!));
    }
    if (performance.now() - t0 > budgetMs) break;
  }
  return uploadQueue.length > 0;
}

function pumpPhotos() {
  while (inflight < MAX_INFLIGHT && photoQueue.length) {
    let bi = 0;
    for (let i = 1; i < photoQueue.length; i++) if (photoQueue[i].prio < photoQueue[bi].prio) bi = i;
    const e = photoQueue.splice(bi, 1)[0];
    if (e.refs <= 0) continue;
    inflight++;
    void buildPhoto(e).finally(() => { inflight--; pumpPhotos(); });
  }
}

async function buildPhoto(e: PhotoEntry): Promise<void> {
  const img = await loadImage(e.url);
  if (e.refs <= 0 && !photoCache.has(e.key)) return;
  if (!img) {
    if (e.url === SILHOUETTE_URL) return;
    // failing / missing photo -> shared silhouette, flagged as fallback
    e.releaseFallback = acquirePhoto(SILHOUETTE_URL, e.maxH, e.prio, (p) => {
      e.result = { ...p, isFallback: true };
      e.uploaded = true;
      e.waiters.forEach((cb) => cb(e.result!));
    });
    return;
  }
  try { await img.decode(); } catch { /* decode() may reject for SVG; drawing still works */ }
  const isSvg = /\.svg(\?|$)/i.test(e.url);
  const nw = isSvg || !img.naturalWidth ? 800 : img.naturalWidth;
  const nh = isSvg || !img.naturalHeight ? 1200 : img.naturalHeight;
  let texture: Texture;
  let aspect = nw / nh;
  if (isSvg || (e.maxH > 0 && nh > e.maxH)) {
    const h = e.maxH > 0 ? Math.min(e.maxH, isSvg ? 1200 : nh) : nh;
    const w = Math.max(1, Math.round((h * nw) / nh));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    if (g) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); }
    texture = new CanvasTexture(c);
    aspect = w / h;
  } else {
    texture = new Texture(img); // native pixels, no re-sampling
  }
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  e.result = { texture, aspect, isFallback: false };
  uploadQueue.push({ tex: texture, entry: e });
}

/** Take a reference on a photo. `cb` fires (possibly synchronously) once the texture is ON THE GPU. Returns release(). */
export function acquirePhoto(url: string, maxH: number, prio: number, cb: PhotoCb): () => void {
  const key = `${url}@${maxH}`;
  let e = photoCache.get(key);
  if (!e) {
    e = { key, url, maxH, refs: 0, prio, result: null, uploaded: false, waiters: new Set(), started: false, dropTimer: null, releaseFallback: null };
    photoCache.set(key, e);
  }
  e.refs++;
  e.prio = Math.min(e.prio, prio);
  if (e.dropTimer) { clearTimeout(e.dropTimer); e.dropTimer = null; }
  e.waiters.add(cb);
  if (e.result && e.uploaded) cb(e.result);
  if (!e.started) { e.started = true; photoQueue.push(e); pumpPhotos(); }
  const entry = e;
  let done = false;
  return () => {
    if (done) return;
    done = true;
    entry.waiters.delete(cb);
    entry.refs--;
    if (entry.refs > 0) return;
    // keep it a few seconds: a card that leaves and re-enters the window does not reload / re-upload
    entry.dropTimer = setTimeout(() => {
      if (entry.refs > 0) return;
      photoCache.delete(entry.key);
      const qi = photoQueue.indexOf(entry);
      if (qi >= 0) photoQueue.splice(qi, 1);
      entry.releaseFallback?.();
      if (!entry.releaseFallback) entry.result?.texture.dispose();
      entry.result = null;
    }, 6000);
  };
}
