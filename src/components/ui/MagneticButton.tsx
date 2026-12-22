// Magnetic aura button. Follows the pointer (strength 0.35); the label travels further than
// the border for depth. Idle Breathe / hover Charge / press Surge (§17.8). 44px min target.
import { forwardRef, useEffect, useRef, type CSSProperties, type MouseEventHandler, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { playSound } from '@/lib/audio';
import { gradients, palette } from '@/motion/palette';
import { breathe } from '@/motion/primitives/breathe';
import { charge } from '@/motion/primitives/charge';
import { surge } from '@/motion/primitives/surge';
import { dur, durFx, ease, fx } from '@/motion/tokens';
import { gsap } from '@/motion/gsapSetup';

export interface MagneticButtonProps {
  children: ReactNode;
  /** Internal route -> react-router Link. */
  to?: string;
  /** External / hash link -> <a>. */
  href?: string;
  onClick?: MouseEventHandler<HTMLElement>;
  type?: 'button' | 'submit' | 'reset';
  /** primary = glowing gradient border, ghost = quiet glass border. */
  variant?: 'primary' | 'ghost';
  /** Magnet strength (default 0.35). */
  strength?: number;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  'aria-label'?: string;
  /** Cursor label, e.g. "VIEW". */
  'data-cursor'?: string;
  target?: string;
  rel?: string;
}

export const MagneticButton = forwardRef<HTMLElement, MagneticButtonProps>(function MagneticButton(
  { children, to, href, onClick, type = 'button', variant = 'primary', strength = fx.magnetic.strength, disabled, className = '', style, target, rel, ...rest },
  fwd,
) {
  const reduced = useReducedMotion();
  const fieldRef = useRef<HTMLSpanElement>(null);
  const bodyRef = useRef<HTMLElement | null>(null);
  const borderRef = useRef<HTMLSpanElement>(null);
  const glowRef = useRef<HTMLSpanElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const field = fieldRef.current;
    const body = bodyRef.current;
    const border = borderRef.current;
    const glow = glowRef.current;
    const label = labelRef.current;
    if (!field || !body || !border || !label || disabled) return;

    const idle = breathe(border, { glow, reduced });  // border scale; glow opacity
    const c = charge(border, { glow, reduced });
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    // Magnet: body (border + label) moves at `strength`; label gets an extra push.
    const bx = gsap.quickTo(body, 'x', { duration: dur.ui, ease: ease.aura });
    const by = gsap.quickTo(body, 'y', { duration: dur.ui, ease: ease.aura });
    const lx = gsap.quickTo(label, 'x', { duration: dur.ui, ease: ease.aura });
    const ly = gsap.quickTo(label, 'y', { duration: dur.ui, ease: ease.aura });

    const move = (e: PointerEvent) => {
      if (reduced || !fine || e.pointerType !== 'mouse') return;
      const r = field.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      bx(dx * strength);
      by(dy * strength);
      lx(dx * strength * (fx.magnetic.labelBoost - 1));
      ly(dy * strength * (fx.magnetic.labelBoost - 1));
    };
    const enter = () => {
      c.start();
      playSound('tick');
    };
    const leave = () => {
      c.stop();
      bx(0);
      by(0);
      lx(0);
      ly(0);
    };
    const down = (e: PointerEvent) => {
      gsap.to(body, { scale: 0.97, duration: durFx.press, ease: ease.aura, overwrite: 'auto' });
      const r = body.getBoundingClientRect();
      surge(body, { origin: { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }, reduced });
    };
    const up = () => gsap.to(body, { scale: 1, duration: dur.micro, ease: ease.aura, overwrite: 'auto' });

    field.addEventListener('pointermove', move);
    field.addEventListener('pointerenter', enter);
    field.addEventListener('pointerleave', leave);
    body.addEventListener('focus', enter);
    body.addEventListener('blur', leave);
    body.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    return () => {
      field.removeEventListener('pointermove', move);
      field.removeEventListener('pointerenter', enter);
      field.removeEventListener('pointerleave', leave);
      body.removeEventListener('focus', enter);
      body.removeEventListener('blur', leave);
      body.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      idle.kill();
      c.kill();
      const all = [body, label, border, glow].filter(Boolean) as Element[];
      gsap.killTweensOf(all);
      gsap.set(all, { clearProps: 'transform,filter,opacity' });
    };
  }, [reduced, disabled, strength]);

  const primary = variant === 'primary';
  const bodyStyle: CSSProperties = {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 44,
    padding: '0 1.75rem',
    borderRadius: 9999,
    color: palette.textHi,
    textDecoration: 'none',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.5 : 1,
    WebkitTapHighlightColor: 'transparent',
    ...style,
  };
  const borderStyle: CSSProperties = primary
    ? {
        background: `linear-gradient(${palette.void2}, ${palette.void2}) padding-box, ${gradients.plasma} border-box`,
        border: '1px solid transparent',
      }
    : { background: 'var(--glass, rgba(255,255,255,0.04))', border: '1px solid rgba(255,255,255,0.14)', backdropFilter: 'blur(12px)' };

  const inner = (
    <>
      {primary && (
        <span
          ref={glowRef}
          aria-hidden="true"
          style={{ position: 'absolute', inset: -2, borderRadius: 9999, background: gradients.plasma, filter: 'blur(18px)', opacity: 0.8, pointerEvents: 'none', zIndex: 0 }}
        />
      )}
      <span ref={borderRef} aria-hidden="true" style={{ position: 'absolute', inset: 0, borderRadius: 9999, pointerEvents: 'none', zIndex: 1, ...borderStyle }} />
      <span ref={labelRef} style={{ position: 'relative', zIndex: 2, display: 'inline-block', font: 'inherit', letterSpacing: '0.04em' }}>
        {children}
      </span>
    </>
  );

  const setBody = (n: HTMLElement | null) => {
    bodyRef.current = n;
    if (typeof fwd === 'function') fwd(n);
    else if (fwd) fwd.current = n;
  };

  const common = { className, style: bodyStyle, 'aria-label': rest['aria-label'], 'data-cursor': rest['data-cursor'] ?? 'VIEW', onClick };

  let el: ReactNode;
  if (to && !disabled) {
    el = (
      <Link ref={setBody as (n: HTMLAnchorElement | null) => void} to={to} {...common}>
        {inner}
      </Link>
    );
  } else if (href && !disabled) {
    el = (
      <a ref={setBody as (n: HTMLAnchorElement | null) => void} href={href} target={target} rel={rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined)} {...common}>
        {inner}
      </a>
    );
  } else {
    el = (
      <button ref={setBody as (n: HTMLButtonElement | null) => void} type={type} disabled={disabled} {...common}>
        {inner}
      </button>
    );
  }

  return (
    <span ref={fieldRef} style={{ display: 'inline-flex', padding: fx.magnetic.field, margin: -fx.magnetic.field }}>
      {el}
    </span>
  );
});

export default MagneticButton;
