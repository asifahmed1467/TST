// Scroll reveal wrapper: useInViewOnce + the Ignite primitive (enter from darkness, once).
import type { CSSProperties, ElementType, ReactNode } from 'react';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { useIgnite } from '@/motion';

interface RevealProps {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
  delay?: number;
  y?: number;
  id?: string;
  'aria-labelledby'?: string;
  'aria-label'?: string;
}

export function Reveal({ children, as: Tag = 'div', className = '', style, delay, y, ...rest }: RevealProps) {
  const { ref, inView } = useInViewOnce<HTMLElement>();
  useIgnite(ref, { when: inView, delay, y });
  return (
    <Tag ref={ref} className={className} style={{ ...style, opacity: inView ? undefined : 0 }} {...rest}>
      {children}
    </Tag>
  );
}

export default Reveal;
