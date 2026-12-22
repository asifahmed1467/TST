// Letter/word reveal: y 100% -> 0 + blur 8px -> 0 (+opacity), stagger from tokens.
// Plays once (on mount, or when scrolled into view). Reduced motion: opacity fade only.
import { createElement, Fragment, useLayoutEffect, useRef, type CSSProperties, type ElementType } from 'react';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { splitTree } from '@/lib/splitText';
import { gradients } from '@/motion/palette';
import { dur, ease, stagger as staggers } from '@/motion/tokens';
import { gsap } from '@/motion/gsapSetup';

export interface SplitTextProps {
  text: string;
  as?: ElementType;
  by?: 'chars' | 'words';
  className?: string;
  style?: CSSProperties;
  /** 'mount' plays immediately, 'inView' when scrolled to (once), 'manual' never auto-plays. */
  trigger?: 'mount' | 'inView' | 'manual';
  delay?: number;
  /** Override stagger (default tokens: letters 0.025 / words 0.06). */
  stagger?: number;
  /** CSS background-image for continuous gradient text (e.g. gradients.plasma). `true` = Plasma. */
  gradient?: string | boolean;
  onDone?: () => void;
}

export function SplitText({
  text,
  as = 'span',
  by = 'chars',
  className,
  style,
  trigger = 'mount',
  delay = 0,
  stagger,
  gradient,
  onDone,
}: SplitTextProps) {
  const reduced = useReducedMotion();
  const { ref: viewRef, inView } = useInViewOnce<HTMLElement>();
  const rootRef = useRef<HTMLElement | null>(null);
  const played = useRef(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const go = trigger === 'mount' || (trigger === 'inView' && inView);
  const tree = splitTree(text);
  const bg = gradient === true ? gradients.plasma : gradient || undefined;

  // Continuous gradient across per-char spans: size each char's background to the full
  // line box and offset it so the gradient reads as one piece of text.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !bg) return;
    const fit = () => {
      const r = root.getBoundingClientRect();
      root.querySelectorAll<HTMLElement>('[data-ch]').forEach((c) => {
        const cr = c.getBoundingClientRect();
        // getBoundingClientRect includes current transform; offsetLeft chain is transform-free.
        const left = cr.left - r.left;
        c.style.backgroundSize = `${r.width}px ${r.height}px`;
        c.style.backgroundPosition = `${-left}px ${-(cr.top - r.top)}px`;
      });
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [bg, text]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !go || played.current) return;
    played.current = true;
    const targets = root.querySelectorAll<HTMLElement>(by === 'chars' ? '[data-ch]' : '[data-w]');
    const ctx = gsap.context(() => {
      if (reduced) {
        gsap.fromTo(targets, { opacity: 0 }, { opacity: 1, duration: dur.ui, ease: ease.aura, delay, onComplete: () => doneRef.current?.() });
        return;
      }
      gsap.fromTo(
        targets,
        { yPercent: 100, opacity: 0, filter: 'blur(8px)' },
        {
          yPercent: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: dur.reveal,
          ease: ease.aura,
          delay,
          stagger: stagger ?? (by === 'chars' ? staggers.letters : staggers.words),
          onComplete: () => {
            gsap.set(targets, { clearProps: 'filter,transform' });
            doneRef.current?.();
          },
        },
      );
    }, root);
    return () => ctx.revert();
  }, [go, by, reduced, delay, stagger]);

  const hidden: CSSProperties = trigger === 'manual' ? {} : { opacity: 0 };
  const charStyle: CSSProperties = bg
    ? { ...hidden, display: 'inline-block', backgroundImage: bg, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextFillColor: 'transparent' }
    : { ...hidden, display: 'inline-block' };

  const wordStyle: CSSProperties =
    by === 'words'
      ? { ...hidden, display: 'inline-block', whiteSpace: 'nowrap', ...(bg ? { backgroundImage: bg, WebkitBackgroundClip: 'text', backgroundClip: 'text', WebkitTextFillColor: 'transparent' } : {}) }
      : { display: 'inline-block', whiteSpace: 'nowrap' };

  return createElement(
    as,
    {
      ref: (n: HTMLElement | null) => {
        rootRef.current = n;
        (viewRef as { current: HTMLElement | null }).current = n;
      },
      className,
      style,
    },
    <span key="sr" className="sr-only">{text}</span>,
    ...tree.map((w, wi) => (
      <Fragment key={wi}>
        <span aria-hidden="true" data-w="" style={wordStyle}>
          {by === 'chars'
            ? w.chars.map((c, ci) => (
                <span key={ci} data-ch="" style={charStyle}>
                  {c}
                </span>
              ))
            : w.word}
        </span>
        {wi < tree.length - 1 ? ' ' : null}
      </Fragment>
    )),
  );
}

export default SplitText;
