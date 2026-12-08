// Masquage du numéro d'un festivalier : indicatif, 2 chiffres, `•••`, 4 derniers par groupes de 2
// (`+221 77 ••• 41 18`). Fonction pure : c'est la seule forme du numéro qui sort du module.

/** Longueur de l'indicatif pays (1 à 3 chiffres) d'après le plan de numérotation de l'UIT. */
function countryCodeLength(digits: string): number {
  const first = digits[0]!;
  const two = digits.slice(0, 2);
  if (first === '1' || first === '7') return 1;
  if (first === '2') return two === '20' || two === '27' ? 2 : 3;
  if (first === '3' || first === '4') return ['35', '37', '38', '42'].includes(two) ? 3 : 2;
  if (first === '5') return ['50', '59'].includes(two) ? 3 : 2;
  if (first === '6') return ['67', '68', '69'].includes(two) ? 3 : 2;
  if (first === '8') return ['85', '88'].includes(two) ? 3 : 2;
  return ['96', '97', '99'].includes(two) ? 3 : 2;
}

/** `+221771234118` → `+221 77 ••• 41 18` ; absent ou mal formé → `null` ; trop court → indicatif seul. */
export function maskPhone(phone: string | null | undefined): string | null {
  if (!phone || !/^\+[1-9][0-9]{6,14}$/.test(phone)) return null;
  const digits = phone.slice(1);
  const cc = digits.slice(0, countryCodeLength(digits));
  const national = digits.slice(cc.length);
  if (national.length < 7) return `+${cc} •••`;
  const tail = national.slice(-4);
  return `+${cc} ${national.slice(0, 2)} ••• ${tail.slice(0, 2)} ${tail.slice(2)}`;
}
