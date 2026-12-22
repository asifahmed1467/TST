import type { CSSProperties, ElementType, HTMLAttributes, ReactNode } from 'react';
import type { Tier } from '@/types/player';

interface GlassPanelProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
  tier?: Tier;
  glow?: boolean;
  children?: ReactNode;
}

/** Glass surface (§2.4): blur + 1px edge + 20px radius + noise. `tier` sets --c. */
export function GlassPanel({ as: Tag = 'div', tier, glow = false, className = '', style, children, ...rest }: GlassPanelProps) {
  const cls = `glass ${glow ? 'glass--glow' : ''} ${className}`.trim();
  return (
    <Tag className={cls} data-tier={tier} style={style as CSSProperties} {...rest}>
      {children}
    </Tag>
  );
}

export default GlassPanel;
