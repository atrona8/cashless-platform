// Statuts de départ des actions sur un bracelet, d'après les passages que la base autorise (`media_transition`,
// `recover_media`, `reinstate`) : un bracelet hors de ces statuts fait répondre l'API 409 (CL020, MEDIA_STATE_INVALID).
// Confort d'affichage : l'API juge.
//   perte (`reportMediaLost`)  : ACTIVE -> SUSPENDED
//   liste noire (`blacklistMedia`) : PERSONALIZED, ISSUED, ACTIVE, SUSPENDED -> BLACKLISTED
//   retrouvé (`recoverMedia`)  : SUSPENDED seulement (« seul un bracelet suspendu peut être retrouvé »)
//   sortie de liste noire (`requestMediaReinstatement`) : BLACKLISTED seulement (409 sinon)
export const MEDIA_ACTION_FROM: Readonly<Record<string, readonly string[]>> = {
  reportMediaLost: ['ACTIVE'],
  blacklistMedia: ['PERSONALIZED', 'ISSUED', 'ACTIVE', 'SUSPENDED'],
  recoverMedia: ['SUSPENDED'],
  requestMediaReinstatement: ['BLACKLISTED'],
};

/** Faux si le statut du bracelet est connu et exclu pour cette action ; vrai si le statut est inconnu. */
export function mediaActionApplies(op: string, status: string | undefined): boolean {
  const from = MEDIA_ACTION_FROM[op];
  return status === undefined || from === undefined || from.includes(status);
}
