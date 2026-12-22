import { club } from './club.config';

/** Pushes club.config theme colors into the CSS variables (re-themes the whole site). */
export function applyClubTheme(): void {
  const r = document.documentElement.style;
  r.setProperty('--aura-1', club.theme.primary);
  r.setProperty('--aura-2', club.theme.secondary);
  r.setProperty('--aura-3', club.theme.accent);
  r.setProperty('--legend', club.theme.legend);
}
