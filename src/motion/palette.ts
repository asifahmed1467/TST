// Aura palette §2.2 / §17.2 — JS mirror of theme.css for GSAP and shaders.
// Runtime values come from club.config (theme); these are the defaults.
import { club } from '@/config/club.config';
import type { Tier } from '@/types/player';

export const palette = {
  void: '#04060D',
  void2: '#0A0E1A',
  aura1: club.theme.primary,
  aura2: club.theme.secondary,
  aura3: club.theme.accent,
  legend: club.theme.legend,
  textHi: '#FBF8EE',
  textMid: '#B4B8C8',
  textLow: '#8088A0',
} as const;

export const tierColor: Record<Tier, string> = {
  legend: palette.legend,
  elite: palette.aura3,
  pro: palette.aura1,
  rising: palette.aura2,
};

export const gradients = {
  plasma: `linear-gradient(135deg, ${palette.aura1}, ${palette.aura2})`,
  nebula: `linear-gradient(135deg, ${palette.aura1}, ${palette.aura3})`,
  ember: `linear-gradient(135deg, ${palette.aura3}, ${palette.legend})`,
  frost: `linear-gradient(135deg, ${palette.aura2}, #FFFFFF)`,
  voidFade: `linear-gradient(to bottom, transparent, ${palette.void})`,
} as const;
