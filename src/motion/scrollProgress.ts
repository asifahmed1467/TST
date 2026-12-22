// Tiny shared store: whole-page scroll progress 0..1 (written by the motion layer via ScrollTrigger).
type Fn = (v: number) => void;
let value = 0;
const subs = new Set<Fn>();

export const scrollProgress = {
  get(): number {
    return value;
  },
  subscribe(fn: Fn): () => void {
    subs.add(fn);
    return () => {
      subs.delete(fn);
    };
  },
  /** Internal: called by the page-progress ScrollTrigger. */
  set(v: number): void {
    const n = v < 0 ? 0 : v > 1 ? 1 : v;
    if (n === value) return;
    value = n;
    subs.forEach((f) => f(n));
  },
};
