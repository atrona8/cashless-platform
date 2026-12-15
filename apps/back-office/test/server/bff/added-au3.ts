/** Ajouts de l'audit du back-office, mission AU-3 (ADR-375) : invitation par lien et renvoi (UX-012). `disableUser` est celui de la mission E. */
export const ADDED_AU3 = [
  ['createStaffInvitation', 'POST', '/operators/{operator_id}/staff-invitations'],
  ['sendUserInvitation', 'POST', '/operators/{operator_id}/users/{user_id}/invitation'],
] as const;
