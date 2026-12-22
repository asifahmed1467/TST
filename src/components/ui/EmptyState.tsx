// Themed empty state (0 players / 0 matches / 0 trophies / no results). Living element: orbit + breathe.
import { useRef, type ReactNode } from 'react';
import { useBreathe, useOrbit } from '@/motion';

interface EmptyStateProps {
  title: string;
  text: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, text, action, className = '' }: EmptyStateProps) {
  const ring = useRef<HTMLSpanElement>(null);
  const ball = useRef<HTMLSpanElement>(null);
  useOrbit(ring, { period: 24 });
  useBreathe(ball);
  return (
    <div className={`glass mx-auto flex max-w-xl flex-col items-center gap-5 px-6 py-14 text-center ${className}`} role="status">
      <span className="relative grid h-24 w-24 place-items-center" aria-hidden>
        <span ref={ring} className="portal-ring absolute inset-0" />
        <span ref={ball} className="loader-ball" />
      </span>
      <p className="font-display text-xl font-bold uppercase text-text-hi sm:text-2xl">{title}</p>
      <p className="max-w-md text-text-mid">{text}</p>
      {action}
    </div>
  );
}

export default EmptyState;
