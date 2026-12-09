// Thème du back-office : préférence `système | clair | sombre`, gardée dans un cookie NON
// sensible (aucun jeton, aucune donnée personnelle). Lue côté serveur par le gabarit racine,
// qui pose `data-theme` sur <html> ; en `system`, aucun attribut et le CSS suit
// `prefers-color-scheme` (aucun script ajouté, CSP inchangée).

export const THEME_COOKIE = 'bo_theme';
export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export const THEME_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

/** Liste fermée : toute valeur autre que `light` ou `dark` (absente, inconnue) vaut `system`. */
export function parseThemePreference(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

/** Valeur de `data-theme` : seulement pour un choix explicite (`undefined` = pas d'attribut). */
export function themeAttribute(pref: ThemePreference): 'light' | 'dark' | undefined {
  return pref === 'system' ? undefined : pref;
}

/** Chaîne pour `document.cookie` (`Secure` dès que la page est servie en https). */
export function themeCookieString(pref: ThemePreference, secure: boolean): string {
  return `${THEME_COOKIE}=${pref}; Path=/; Max-Age=${THEME_MAX_AGE_SECONDS}; SameSite=Lax${
    secure ? '; Secure' : ''
  }`;
}
