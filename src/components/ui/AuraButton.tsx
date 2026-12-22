// Interactive element with the full §17.8 contract: idle Breathe, hover/focus Charge, press Surge
// (all via useAuraInteraction from the motion system). Renders a <button> or <a>.
import { forwardRef, useImperativeHandle, useRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useAuraInteraction } from '@/motion';

type Common = { children: ReactNode; idle?: boolean; sound?: boolean };
type BtnProps = Common & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
type AnchorProps = Common & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export const AuraButton = forwardRef<HTMLElement, BtnProps | AnchorProps>(function AuraButton(props, fwd) {
  const { children, idle = false, sound = true, className = '', ...rest } = props;
  const ref = useRef<HTMLElement>(null);
  useImperativeHandle(fwd, () => ref.current as HTMLElement);
  useAuraInteraction(ref, { idle, sound });
  const cls = `relative ${className}`;
  if ('href' in rest && rest.href !== undefined) {
    const a = rest as AnchorProps;
    return (
      <a {...a} ref={ref as React.Ref<HTMLAnchorElement>} className={cls}>
        {children}
      </a>
    );
  }
  const b = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button type="button" {...b} ref={ref as React.Ref<HTMLButtonElement>} className={cls}>
      {children}
    </button>
  );
});

export default AuraButton;
