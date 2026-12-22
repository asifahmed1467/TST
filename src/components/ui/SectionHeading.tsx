import type { ReactNode } from 'react';

interface SectionHeadingProps {
  id: string;
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  align?: 'left' | 'center';
  className?: string;
}

/** Eyebrow + H2 (+ lead). `id` must match the section's aria-labelledby. */
export function SectionHeading({ id, eyebrow, title, lead, align = 'left', className = '' }: SectionHeadingProps) {
  return (
    <header className={`${align === 'center' ? 'mx-auto text-center' : ''} max-w-3xl ${className}`}>
      <p className={`eyebrow ${align === 'center' ? 'justify-center' : ''}`}>{eyebrow}</p>
      <h2 id={id} className="section-h2 mt-4 text-text-hi">
        {title}
      </h2>
      {lead ? <p className="mt-4 max-w-xl text-text-mid">{lead}</p> : null}
    </header>
  );
}

export default SectionHeading;
