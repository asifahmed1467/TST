import type { CSSProperties } from 'react';
// Club Manifesto (§4.3). Pinned + scrubbed by the motion timeline (words lit one by one).
// CSS blobs drift slowly behind (useDrift). Markup is plain text so it reads fine without JS motion.
import { useRef } from 'react';
import { club } from '@/config/club.config';
import { useDrift, useManifesto } from '@/motion';

export function Manifesto() {
  const sectionRef = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const blobA = useRef<HTMLDivElement>(null);
  const blobB = useRef<HTMLDivElement>(null);
  const blobC = useRef<HTMLDivElement>(null);
  useManifesto(sectionRef, textRef);
  useDrift(blobA, { rise: 60, sway: 40, opacity: 0.5 });
  useDrift(blobB, { rise: 80, sway: 30, opacity: 0.4 });
  useDrift(blobC, { rise: 50, sway: 50, opacity: 0.35 });

  return (
    <section
      ref={sectionRef}
      id="manifesto"
      aria-labelledby="manifesto-title"
      className="relative flex min-h-[100dvh] items-center overflow-hidden px-5 py-24 md:px-10"
    >
      <div aria-hidden className="absolute inset-0">
        <div ref={blobA} className="blob left-[-10%] top-[8%] h-[55vmax] w-[55vmax] max-h-[48rem] max-w-[48rem]" style={{ '--b': 'var(--aura-1)', opacity: 0.28 } as CSSProperties} />
        <div ref={blobB} className="blob bottom-[-12%] right-[-8%] h-[50vmax] w-[50vmax] max-h-[44rem] max-w-[44rem]" style={{ '--b': 'var(--aura-3)', opacity: 0.18 } as CSSProperties} />
        <div ref={blobC} className="blob left-[38%] top-[40%] h-[34vmax] w-[34vmax] max-h-[30rem] max-w-[30rem]" style={{ '--b': 'var(--aura-2)', opacity: 0.14 } as CSSProperties} />
        <div className="absolute inset-0 bg-void/40" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-5xl">
        <h2 id="manifesto-title" className="eyebrow">
          Manifesto
        </h2>
        <p
          ref={textRef}
          role="group" /* the word-split hook labels this element; aria-label needs a role */
          className="mt-8 font-display font-bold leading-[1.18] tracking-tight text-text-hi"
          style={{ fontSize: 'clamp(1.35rem, 4.2vw, 3.4rem)' }}
        >
          {club.manifesto}
        </p>
      </div>
    </section>
  );
}

export default Manifesto;
