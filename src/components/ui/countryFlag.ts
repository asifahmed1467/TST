/** ISO 3166-1 alpha-2 code -> flag emoji (regional indicators). Returns '' for anything else. */
export function countryFlag(code?: string): string {
  if (!code || !/^[a-zA-Z]{2}$/.test(code)) return '';
  const base = 0x1f1e6;
  return [...code.toUpperCase()].map((c) => String.fromCodePoint(base + c.charCodeAt(0) - 65)).join('');
}

/** Localised country name when the runtime knows it, else the code. */
export function countryName(code?: string): string {
  if (!code) return '';
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}
