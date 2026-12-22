// Hero cinematic (phones + desktop): the hero is a CSS-sticky stage inside a tall runway
// ([data-hero-pin]); scroll progress through the runway scrubs ONE timeline in depth:
// aura rings tilt/scale/fly toward the camera, orbit marks revolve, the title words travel in Z
// with a rotateX/rotateY tilt, parallax layers move at different speeds, glow ramps to a peak,
// then everything dissolves and the stage releases into the next section.
// Sticky (compositor-native, no pin spacer, no fixed-position jitter) + `svh` sizing = no address-bar jump,
// native touch scroll untouched. Transform / opacity only. Reduced motion is handled by the caller (no pin).
import { gsap, ScrollTrigger, refreshSoon } from '../gsapSetup';
import { isMobileTier } from '../device';
import { easeScrub, fxHero } from '../tokens';
import type { HeroSceneLike, Killable } from './types';

export interface HeroCinematicOptions {
  /** Tall runway element (`[data-hero-pin]`). */
  runway: HTMLElement;
  /** Sticky stage (the <section>). */
  stage: HTMLElement;
  getScene: () => HeroSceneLike | null;
}

const q = (root: Element, name: string) => Array.from(root.querySelectorAll<HTMLElement>(`[data-hero="${name}"]`));

export function heroCinematic({ runway, stage, getScene }: HeroCinematicOptions): Killable {
  const mobile = isMobileTier();
  const P = fxHero.perspective;
  const vh = () => window.innerHeight;

  const ctx = gsap.context(() => {
    const scene = q(stage, 'scene');
    const rings = q(stage, 'ring');
    const orbit = q(stage, 'orbit');
    const glow = q(stage, 'glow');
    const mark = q(stage, 'mark');
    const tagline = q(stage, 'tagline');
    const cta = q(stage, 'cta');
    const hint = q(stage, 'hint');
    const words = Array.from(stage.querySelectorAll<HTMLElement>('#hero-title [data-w]'));
    gsap.set([...rings, ...orbit, ...words, ...mark, ...tagline, ...scene], { transformPerspective: P });
    gsap.set(stage.querySelectorAll('[data-hero]'), { willChange: 'transform, opacity' });

    const p = { v: 0 };
    const tl = gsap.timeline({
      defaults: { ease: easeScrub },
      scrollTrigger: {
        trigger: runway,
        start: 'top top',
        end: 'bottom bottom',
        scrub: mobile ? fxHero.scrub.mobile : true,
        invalidateOnRefresh: true,
        onLeave: () => gsap.set(stage.querySelectorAll('[data-hero]'), { willChange: 'auto' }),
        onEnterBack: () => gsap.set(stage.querySelectorAll('[data-hero]'), { willChange: 'transform, opacity' }),
      },
    });

    // Sphere dolly (3D scene) follows the same progress.
    tl.to(p, { v: 1, duration: 1, onUpdate: () => getScene()?.setScrollProgress(p.v) }, 0);
    // 3D canvas plate: pushes toward the lens, dissolves in the release.
    tl.to(scene, { scale: 1.45, z: 120, rotationX: 7, duration: 1 }, 0);
    tl.to(scene, { opacity: 0, duration: 1 - fxHero.releaseAt }, fxHero.releaseAt);

    // Aura rings: flat discs stand up, spin and rush the camera (deeper ring = faster, bigger).
    rings.forEach((r, i) => {
      const d = Number(r.dataset.depth ?? i + 1);
      const dir = i % 2 ? -1 : 1;
      tl.fromTo(
        r,
        { rotationX: fxHero.ring.rotX[0], rotationY: 0, scale: fxHero.ring.scale[0], z: 0, opacity: 0.9 },
        { rotationX: fxHero.ring.rotX[1], rotationY: fxHero.ring.rotY[1] * dir * d, scale: fxHero.ring.scale[1] * (0.7 + d * 0.3), z: fxHero.ring.z * d, duration: fxHero.releaseAt },
        0,
      );
      tl.to(r, { opacity: 0, duration: 1 - fxHero.releaseAt }, fxHero.releaseAt);
    });
    // Orbit marks revolve in depth.
    orbit.forEach((o, i) => {
      const dir = i % 2 ? -1 : 1;
      tl.fromTo(o, { rotationZ: 0, rotationX: 62, z: 0, opacity: 1 }, { rotationZ: fxHero.orbit.rotZ * dir, rotationX: 24, z: fxHero.orbit.z, duration: fxHero.releaseAt }, 0);
      tl.to(o, { opacity: 0, duration: 1 - fxHero.releaseAt }, fxHero.releaseAt);
    });

    // Glow intensity ramps to the charge point, then bursts out.
    tl.fromTo(glow, { opacity: fxHero.glow.from, scale: 0.8 }, { opacity: fxHero.glow.peak, scale: 1.5, duration: fxHero.glow.at }, 0);
    tl.to(glow, { opacity: 0, scale: 2, duration: 1 - fxHero.glow.at }, fxHero.glow.at);

    // Parallax layers at different speeds (far -> near).
    const [l0, l1, l2] = fxHero.layerVh;
    tl.to(cta, { y: () => (vh() * l0) / 100, duration: fxHero.releaseAt }, 0);
    tl.to(tagline, { y: () => (vh() * l1) / 100, z: 90, duration: fxHero.releaseAt }, 0);
    tl.to(words, { y: () => (vh() * (l1 + l2)) / 200, duration: fxHero.releaseAt }, 0);
    tl.to(mark, { y: () => (vh() * l2) / 100, z: 60, duration: fxHero.releaseAt }, 0);

    // Title words fly through the lens, staggered, alternating tilt.
    const t = fxHero.title;
    words.forEach((w, i) => {
      const dir = i % 2 ? -1 : 1;
      const at = i * t.stagger;
      tl.to(w, { z: t.z, scale: t.scale, rotationX: t.rotX, rotationY: t.rotY * dir, duration: fxHero.releaseAt - at }, at);
      tl.to(w, { opacity: 0, duration: 1 - fxHero.releaseAt + 0.04 }, fxHero.releaseAt - 0.04 + at * 0.4);
    });
    // Supporting copy leaves earlier so the title owns the moment.
    tl.to([...tagline, ...mark], { opacity: 0, duration: 0.2 }, 0.5);
    tl.to(cta, { autoAlpha: 0, duration: 0.18 }, 0.55);
    tl.to(hint, { autoAlpha: 0, duration: 0.1 }, 0);
  }, stage);

  refreshSoon();
  return {
    kill: () => {
      getScene()?.setScrollProgress(0);
      ctx.revert();
      ScrollTrigger.getAll().forEach((st) => {
        if (st.trigger === runway) st.kill();
      });
    },
  };
}
