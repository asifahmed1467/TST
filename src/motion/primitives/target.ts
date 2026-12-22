// Shared target model for every aura primitive.
// A primitive drives either DOM elements (transform / opacity / filter only)
// or a "Drive": plain numbers living on shader uniforms / three.js objects.

export interface Scalar {
  value: number;
}
export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

/**
 * Plain-object target. `AuraUniforms` (src/three/uniforms.ts) is structurally a Drive,
 * so `charge(uniforms, ...)` works directly. Add `scale`/`position`/`rotation` of a
 * three.js object to animate it too: `{ ...uniforms, scale: mesh.scale }`.
 */
export interface Drive {
  uIntensity?: Scalar; // 0..1 base, up to 2 when charged
  uCharge?: Scalar; // 0..1
  speed?: Scalar; // particle speed multiplier (1 -> 2.5 on charge)
  shockwave?: Scalar; // 0..1 ring progress (surge)
  shimmer?: Scalar; // 0..1 sweep progress
  scale?: Vec3Like;
  position?: Vec3Like;
  rotation?: Vec3Like;
}

export type DomTarget = Element | Element[] | NodeListOf<Element>;
export type MotionTarget = DomTarget | Drive;

export const isDom = (t: unknown): t is DomTarget =>
  typeof Element !== 'undefined' &&
  (t instanceof Element || Array.isArray(t) || (typeof NodeList !== 'undefined' && t instanceof NodeList));

export function toElements(t: DomTarget | null | undefined): Element[] {
  if (!t) return [];
  if (typeof Element !== 'undefined' && t instanceof Element) return [t];
  return Array.from(t as ArrayLike<Element>);
}

export function prefersReduced(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export interface PrimitiveOptions {
  /** Force the reduced-motion variant on/off. Defaults to the media query. */
  reduced?: boolean;
}

/** Handle returned by every primitive. */
export interface MotionHandle {
  kill: () => void;
}

export const isReduced = (o?: PrimitiveOptions) => o?.reduced ?? prefersReduced();
