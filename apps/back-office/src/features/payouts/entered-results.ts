// La lecture d'un versement ne dit pas qui a saisi le résultat (contrat inchangé). Cet onglet retient les
// saisies de la personne (versement et numéro de saisie) pour ne pas lui proposer de les valider. Confort
// d'affichage seulement : l'API refuse (`409 PAYOUT_SAME_PERSON`). Aucune donnée du versement n'est gardée.
const PREFIX = 'payout-entry:';
const key = (userId: string, payoutId: string, entryNo: number): string =>
  `${PREFIX}${userId}:${payoutId}:${entryNo}`;

export function rememberOwnEntry(userId: string, payoutId: string, entryNo: number | undefined) {
  if (entryNo === undefined) return;
  try {
    window.sessionStorage.setItem(key(userId, payoutId, entryNo), '1');
  } catch {
    // Stockage indisponible : l'API reste juge.
  }
}

export function isOwnEntry(userId: string, payoutId: string, entryNo: number | undefined): boolean {
  if (entryNo === undefined) return false;
  try {
    return window.sessionStorage.getItem(key(userId, payoutId, entryNo)) !== null;
  } catch {
    return false;
  }
}

/** À la déconnexion : rien de la session ne reste dans l'onglet. */
export function forgetOwnEntries() {
  try {
    const all = Array.from({ length: window.sessionStorage.length }, (_, i) =>
      window.sessionStorage.key(i),
    );
    for (const k of all) if (k?.startsWith(PREFIX)) window.sessionStorage.removeItem(k);
  } catch {
    // Stockage indisponible : rien n'a été retenu.
  }
}
