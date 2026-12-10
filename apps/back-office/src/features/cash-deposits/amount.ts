/** Décimales de la devise (XOF : 0, EUR : 2…), selon la même table que l'affichage des montants. */
export function fractionDigitsOf(currency: string): number {
  return (
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
      .maximumFractionDigits ?? 0
  );
}

/**
 * Montant saisi en unités de la devise (« 4500 » ou « 45,50 ») → unités mineures entières du contrat.
 * `null` si la saisie n'est pas un nombre positif avec au plus les décimales de la devise.
 */
export function parseAmountMinor(text: string, currency: string): number | null {
  const digits = fractionDigitsOf(currency);
  const m = /^(\d{1,12})(?:[.,](\d+))?$/.exec(text.trim());
  if (!m) return null;
  const frac = m[2] ?? '';
  if (frac.length > digits) return null;
  const minor = Number(`${m[1]}${frac.padEnd(digits, '0')}`);
  return Number.isSafeInteger(minor) && minor > 0 ? minor : null;
}
