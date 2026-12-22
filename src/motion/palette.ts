// Aura palette §2.2 / §17.2 — JS mirror of theme.css for GSAP and shaders.
// Runtime values come from club.config (theme); these are the defaults.
import { club } from '@/config/club.config';
import type { Tier } from '@/types/player';

export const palette = {
  void: '#05030A',
  void2: '#0C0817',
  aura1: club.theme.primary,
  aura2: club.theme.secondary,
  aura3: club.theme.accent,
  legend: club.theme.legend,
  textHi: '#F4F1FF',
  textMid: '#A9A3C2',
  textLow: '#7D769A',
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
