/** Ajout de l'audit du back-office, mission AU-3 (ADR-359) : désactivation d'un compte (UX-045). */
export const ADDED_AU3 = [
  ['disableUser', 'POST', '/operators/{operator_id}/users/{user_id}/disable'],
] as const;
