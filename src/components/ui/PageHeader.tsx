import type { ReactNode } from 'react';

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  lead?: ReactNode;
  children?: ReactNode;
  id?: string;
}

/** Shared page top: eyebrow + the page's single h1 (gradient + halo) + lead. */
export function PageHeader({ eyebrow, title, lead, children, id = 'page-title' }: PageHeaderProps) {
  return (
    <header className="relative">
      <p className="eyebrow">{eyebrow}</p>
      <h1 id={id} className="page-h1 mt-4">
        <span className="aura-headline" data-text={title}>{title}</span>
      </h1>
      {lead ? <p className="mt-4 max-w-xl text-text-mid">{lead}</p> : null}
      {children}
    </header>
  );
}

export default PageHeader;
