import { useState } from 'react';
import type { Player } from '@/types/player';

export const SILHOUETTE = '/players/_silhouette.svg';

/** `photo` is a path under /players/ (or an absolute URL / root path). */
export function resolvePhoto(photo?: string): string {
  if (!photo) return SILHOUETTE;
  if (/^(https?:)?\/\//.test(photo) || photo.startsWith('/')) return photo;
  return `/players/${photo}`;
}

interface PlayerPhotoProps {
  player: Pick<Player, 'name' | 'position' | 'photo'>;
  className?: string;
  priority?: boolean;
  sizes?: string;
}

/** Player image with silhouette fallback for missing / broken photos. alt = name + position (§11). */
export function PlayerPhoto({ player, className = '', priority = false }: PlayerPhotoProps) {
  const [broken, setBroken] = useState(false);
  const src = broken ? SILHOUETTE : resolvePhoto(player.photo);
  return (
    <img
      src={src}
      alt={`${player.name} — ${player.position}`}
      width={800}
      height={1200}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      onError={() => setBroken(true)}
      className={className}
    />
  );
}

export const hasRealPhoto = (p: Pick<Player, 'photo'>) => Boolean(p.photo);

export default PlayerPhoto;
