// Off-screen / hidden-tab gate for infinite loops (Breathe, Drift, Orbit, Shimmer).
// One shared IntersectionObserver: a looping tween whose host is off-screen is PAUSED (zero ticker work
// for it) and resumed when it comes back. Hidden tab: every gated loop pauses too (GSAP's ticker already
// sleeps with rAF, this also stops the catch-up burst on return).
import gsap from 'gsap';

type Animation = gsap.core.Animation;
void gsap;

interface Entry {
  anims: Animation[];
  visible: boolean;
  hiddenTab: boolean;
}

const entries = new Map<Element, Entry>();
let io: IntersectionObserver | null = null;
let visListener = false;

const apply = (e: Entry) => {
  const run = e.visible && !e.hiddenTab;
  for (const a of e.anims) {
    if (run) {
      if (a.paused()) a.resume();
    } else if (!a.paused()) a.pause();
  }
};

function ensure() {
  if (typeof IntersectionObserver === 'undefined') return;
  io ??= new IntersectionObserver(
    (list) => {
      for (const it of list) {
        const e = entries.get(it.target);
        if (!e) continue;
        e.visible = it.isIntersecting;
        apply(e);
      }
    },
    { rootMargin: '120px 0px' },
  );
  if (!visListener && typeof document !== 'undefined') {
    visListener = true;
    document.addEventListener('visibilitychange', () => {
      const hidden = document.hidden;
      entries.forEach((e) => {
        e.hiddenTab = hidden;
        apply(e);
      });
    });
  }
}

/**
 * Gate `anims` on the visibility of `host`. Returns an undo (resumes + stops watching).
 * Safe to call with several tweens for one host; several hosts share the observer.
 */
export function gateLoop(host: Element | null | undefined, anims: Animation[]): () => void {
  if (!host || !anims.length || typeof IntersectionObserver === 'undefined') return () => undefined;
  ensure();
  const prev = entries.get(host);
  if (prev) prev.anims.push(...anims);
  else {
    entries.set(host, { anims: [...anims], visible: true, hiddenTab: typeof document !== 'undefined' && document.hidden });
    io?.observe(host);
  }
  const e = entries.get(host);
  if (e) apply(e);
  return () => {
    const cur = entries.get(host);
    if (!cur) return;
    cur.anims = cur.anims.filter((a) => !anims.includes(a));
    anims.forEach((a) => a.paused() && a.resume());
    if (!cur.anims.length) {
      entries.delete(host);
      io?.unobserve(host);
    }
  };
}

/** Visibility flag for cadence-based loops (Shimmer's delayed calls): returns { get(), stop() }. */
export function watchVisible(host: Element): { get: () => boolean; stop: () => void } {
  let vis = true;
  if (typeof IntersectionObserver === 'undefined') return { get: () => true, stop: () => undefined };
  const o = new IntersectionObserver(([en]) => (vis = !!en?.isIntersecting), { rootMargin: '120px 0px' });
  o.observe(host);
  return { get: () => vis && !(typeof document !== 'undefined' && document.hidden), stop: () => o.disconnect() };
}
