import { forwardRef } from 'react';

interface CounterProps {
  value: number;
  label?: string;
  pad?: number;
  suffix?: string;
  className?: string;
}

/** Number tile content. The count-up timeline (src/motion/timelines/statsCountUp) animates `[data-count]`. */
export const Counter = forwardRef<HTMLSpanElement, CounterProps>(function Counter(
  { value, label, pad = 0, suffix = '', className = '' },
  ref,
) {
  const text = String(value).padStart(pad, '0');
  return (
    <span className={`inline-flex flex-col ${className}`}>
      <span
        ref={ref}
        data-count={value}
        data-pad={pad}
        data-suffix={suffix}
        className="font-mono text-4xl font-bold tabular-nums md:text-6xl"
        style={{ backgroundImage: 'var(--grad-plasma)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}
      >
        {`${text}${suffix}`}
      </span>
      {label ? <span className="mt-1 text-xs uppercase tracking-[0.18em] text-text-mid">{label}</span> : null}
    </span>
  );
});

export default Counter;
